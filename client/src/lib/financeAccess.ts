export function canRenderFinancialTool(input: { isLoading: boolean; permissions: string[] | undefined; permission: string }) {
  return input.isLoading || Boolean(input.permissions?.includes(input.permission));
}
