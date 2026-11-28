import { validateActionJson, ActionScope, ActionValidation, RawScreen } from 'blindfold_core';

export function coreLinked(scope: ActionScope): ActionValidation {
  return validateActionJson('{"type":"back"}', scope);
}

export type CoreScreen = RawScreen;
