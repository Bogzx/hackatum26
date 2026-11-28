import { AgentCommand, AgentEvent } from './Protocol';

export type AgentListener = (event: AgentEvent) => void;
export type Unsubscribe = () => void;
export type GatewayListener = (gateway: string) => void;

// The only way the UI talks to the agent. The real implementation forwards to the accessibility extension.
export interface AgentControl {
  // Resolves false when the command could not be delivered.
  send(command: AgentCommand): Promise<boolean>;
  subscribe(listener: AgentListener): Unsubscribe;
  // The gateway the agent runs tasks against, when the agent decides it (the UiTest runner).
  onGateway(listener: GatewayListener): Unsubscribe;
  // The launcher label of an app, or the bundle name when it is not known.
  appLabel(app: string): string;
}

export interface GatewayProbe {
  reachable(gateway: string): Promise<boolean>;
}
