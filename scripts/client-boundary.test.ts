import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const app = path.resolve(import.meta.dir, '..');
const rust = process.env.PIONEER_RUST_ROOT;
if (!rust) throw new Error('PIONEER_RUST_ROOT must name the pinned Client worktree');
const native = path.join(app, 'modules/pioneer-client-nitro');
const read = (file: string) => readFileSync(file, 'utf8');
const source = read(path.join(rust, 'crates/client-ffi/src/lib.rs'));
const header = read(path.join(native, 'cpp/pioneer_client_ffi.h'));
const cpp = read(path.join(native, 'cpp/HybridPioneerClient.cpp'));
const declarations = read(path.join(native, 'cpp/HybridPioneerClient.hpp'));
const symbols = (value: string, pattern: RegExp) =>
    [...new Set([...value.matchAll(pattern)].map((match) => match[1]))].sort();

test('every exported Rust ABI symbol has exactly its C declaration and a native consumer', () => {
    const exported = [
        ...new Set([
            ...symbols(source, /pub (?:unsafe )?extern "C" fn (pioneer_client_ffi_\w+)\(/g),
            ...symbols(source, /ffi_client_json_(?:typed_)?method!\(\s*(pioneer_client_ffi_\w+),/g),
        ]),
    ].sort();
    expect(exported.length).toBeGreaterThan(40);
    expect(symbols(header, /\b(pioneer_client_ffi_\w+)\(/g)).toEqual(exported);
    for (const name of exported) {
        expect(cpp).toContain(name);
        const declaration = header.split('\n').find((line) => line.includes(`${name}(`))!;
        expect(declaration.endsWith(';')).toBe(true);
        if (
            ![
                'pioneer_client_ffi_client_create',
                'pioneer_client_ffi_client_destroy',
                'pioneer_client_ffi_string_destroy',
            ].includes(name)
        )
            expect(declaration.startsWith('char* ')).toBe(true);
    }
    expect(header).toContain('void pioneer_client_ffi_string_destroy(char* value);');
    expect(cpp).toContain('std::unique_ptr<char, decltype(&pioneer_client_ffi_string_destroy)>');
});

test('Nitro source, generated interface and implementation expose the same methods without orphan declarations', () => {
    const spec = read(path.join(native, 'src/PioneerClient.nitro.ts'));
    const generated = read(
        path.join(native, 'nitrogen/generated/shared/c++/HybridPioneerClientSpec.hpp'),
    );
    const names = symbols(spec, /\b(\w+Json)\(/g);
    expect(symbols(cpp, /HybridPioneerClient::(\w+Json)\(/g)).toEqual(names);
    expect(symbols(declarations, /\b(\w+Json)\(/g)).toEqual(names);
    expect(symbols(generated, /\b(\w+Json)\(/g)).toEqual(names);
    expect(declarations).not.toMatch(/override;\s*const std::string&/);
});

test('native dispatch is bounded with separate delivery and shutdown slots and one process holder', () => {
    expect(cpp).toContain('const size_t limit = delivery || control ? 1 : 64;');
    expect(cpp).toContain(
        'operation == pioneer_client_ffi_client_wait_publications, operation == pioneer_client_ffi_client_shutdown',
    );
    expect(cpp).toContain('holder_(processHolder())');
    expect(cpp).toContain('client_boundary_overloaded');
    expect(cpp).toContain('validatePayloadSize(payload.size())');
    expect(cpp.indexOf('validatePayloadSize(size)')).toBeLessThan(
        cpp.indexOf('std::vector<uint8_t> bytes(size)'),
    );
    expect(cpp).not.toContain('gateway_next_events');
    expect(source).not.toContain('ClientFfiActiveThreadInner');
    expect(source).not.toContain('ClientRuntimeCompatibility');
});

test('OTA runtime identity prevents mixed old-native/new-JS artifacts and preserves independent rollback', () => {
    const evaluate = (version: string) => {
        const context = {
            process: { env: { APP_VERSION: version } },
            module: { exports: {} as { runtimeVersion: string } },
        };
        vm.runInNewContext(read(path.join(app, 'app.config.js')), context);
        return context.module.exports;
    };
    expect(evaluate('1.0').runtimeVersion).toBe('1.0-client-ffi-5');
    expect(evaluate('1.0').runtimeVersion).not.toBe('1.0');
    // Older bundles expect native modules removed from this runtime.
    expect(evaluate('1.0').runtimeVersion).not.toBe('1.0-client-ffi-5-app-view-1');
    expect(evaluate('1.0').runtimeVersion).not.toBe('1.0-client-ffi-4-app-view-1');
    expect(evaluate('1.0').runtimeVersion).not.toBe('1.0-client-ffi-3-app-view-1');
    expect(evaluate('1.1').runtimeVersion).toBe('1.1-client-ffi-5');
    expect(source).toContain('boundary_version: 3');
    expect(read(path.join(app, 'src/client/native.ts'))).toContain('boundary_version !== 3');
    for (const relative of ['crates/desktop/Cargo.toml', 'crates/client/Cargo.toml']) {
        const manifest = read(path.join(rust!, relative));
        expect(manifest).not.toMatch(/^pioneer-client-ffi\s*=/m);
        expect(manifest).not.toMatch(/^.*nitro.*=/m);
    }
});
