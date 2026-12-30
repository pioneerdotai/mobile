export const categories = [
    'approvals',
    'questions',
    'completions',
    'errors',
    'tasks',
    'reviews',
    'workflows',
    'mentions',
] as const;
export type Category = (typeof categories)[number];
export type Choices = Partial<Record<Category, boolean>>;

// Keep the independent UI choices even when two switches gate the same event.
const requirements: Record<string, readonly Category[]> = {
    'approval.requested': ['approvals'],
    'input.requested': ['questions'],
    'turn.completed': ['completions'],
    'turn.failed': ['errors'],
    'task.completed': ['tasks'],
    'task.failed': ['tasks', 'errors'],
    'task.review_requested': ['reviews'],
    'workflow.completed': ['workflows'],
    'workflow.failed': ['workflows', 'errors'],
    'message.mentioned': ['mentions'],
};

export function accepts(choices: Choices, type: string) {
    return (
        !Object.hasOwn(requirements, type) || requirements[type].every((c) => choices[c] !== false)
    );
}

export function enabledTypes(choices: Choices, existing: readonly string[]) {
    return [
        ...existing.filter((type) => !Object.hasOwn(requirements, type)),
        ...Object.keys(requirements).filter((type) => accepts(choices, type)),
    ].sort();
}
