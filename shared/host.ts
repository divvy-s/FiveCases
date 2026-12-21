export type HostStatus = 'ready' | 'sign-in' | 'invalid';
export type HostMethods = { checkHost: () => HostStatus };
