// Blindfold's other apps: Agent Assistant (opens the agent's screen) and the helper that switches the extension on.
const COMPANIONS: string[] = ['org.blindfold.assistant', 'org.blindfold.helper'];

// Blindfold's own apps, never the target of a task. The demo apps (org.blindfold.fixture.*) are ordinary apps.
export function isOwnApp(app: string, ownBundle: string): boolean {
  return app === ownBundle || COMPANIONS.indexOf(app) >= 0;
}
