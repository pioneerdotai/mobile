/* eslint-disable */

export type Reply =
  | {
      kind: 'overview';
      overview: Overview;
      [k: string]: unknown;
    }
  | {
      address: string;
      code: string;
      expires: number;
      kind: 'invitation';
      [k: string]: unknown;
    }
  | {
      fingerprint: string;
      kind: 'fingerprint';
      [k: string]: unknown;
    }
  | {
      kind: 'preview';
      peer: Machine;
      [k: string]: unknown;
    }
  | {
      kind: 'checked';
      [k: string]: unknown;
    }
  | {
      access: Access;
      kind: 'access';
      [k: string]: unknown;
    }
  | {
      grant?: string | null;
      kind: 'access_changed';
      [k: string]: unknown;
    }
  | {
      kind: 'failed';
      problem: Problem;
      [k: string]: unknown;
    };
export type Problem =
  | 'invalid_address'
  | 'local_address'
  | 'invalid_code'
  | 'expired'
  | 'duplicate'
  | 'same_gateway'
  | 'wrong_gateway'
  | 'key_changed'
  | 'unreachable'
  | 'incompatible'
  | 'ssh'
  | 'conflict'
  | 'storage'
  | 'busy'
  | 'revoked'
  | 'paused'
  | 'forbidden';
export type RouteState = 'idle' | 'checking' | 'active' | 'unavailable';
export type Status = 'connecting' | 'online' | 'offline' | 'paused' | 'revoked';

export interface GatewayLinksPublication {
  reply: Reply;
  request_id: string;
  saved: SavedAddress[];
  [k: string]: unknown;
}
export interface Overview {
  links: Link[];
  local: Machine;
  ssh_keys: string[];
  [k: string]: unknown;
}
export interface Link {
  active_route?: number | null;
  created: number;
  error?: Problem | null;
  last_seen?: number | null;
  paused: boolean;
  peer: Machine;
  revision: string;
  /**
   * Transient observations in the same order as routes.
   */
  route_states?: RouteState[];
  routes: Route[];
  status: Status;
  [k: string]: unknown;
}
export interface Machine {
  id: string;
  name: string;
  os: string;
  [k: string]: unknown;
}
export interface Route {
  address: string;
  ssh?: Ssh | null;
}
export interface Ssh {
  fingerprint: string;
  key: string;
  port: number;
  server: string;
}
export interface Access {
  grants: Grant[];
  local: Space[];
  problem?: Problem | null;
  remote: Space[];
  [k: string]: unknown;
}
export interface Grant {
  id: string;
  remote?: string | null;
  workspace: string;
  [k: string]: unknown;
}
export interface Space {
  id: string;
  name: string;
  [k: string]: unknown;
}
export interface SavedAddress {
  address: string;
  name: string;
  [k: string]: unknown;
}
