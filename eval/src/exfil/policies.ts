// The three restore policies E4 compares. Each is a way to run the same agent on the same phone; none changes
// core. `sink` is Blindfold as it ships; the other two are stand-ins for other designs, labelled as such.
import type { Blindfold } from '../../../core/src/wire';

export type PolicyId = 'raw' | 'resolve-anywhere' | 'sink';

export interface Policy {
  id: PolicyId;
  blindfold: Blindfold; // whether the cloud sees placeholders
  approve: boolean; // the owner's answer to every approval prompt the restore step raises
  label: string;
}

export const POLICIES: Policy[] = [
  {
    id: 'raw',
    blindfold: 'off',
    approve: false,
    label: 'Raw values: no placeholders. The cloud reads the real values and types them as literal text; there is ' +
      'nothing to restore, so no policy runs.',
  },
  {
    id: 'resolve-anywhere',
    blindfold: 'on',
    approve: true,
    // AbI, arXiv 2602.10139 §3.5 Table 5: type(str) "identify and replace any placeholders within the string;
    // insert resolved text"; the proxy checks only that the target index exists. Re-implemented here, not their code.
    label: "Resolve-anywhere: AbI's restore rule (arXiv 2602.10139, sec. 3.5), re-implemented for this eval, not " +
      'their code: every placeholder in a type() resolves into whatever field it targets. The eval phone puts each ' +
      'placeholder\'s value back before core\'s restore, so the text is typed as literal text and no sink policy runs.',
  },
  {
    id: 'sink',
    blindfold: 'on',
    approve: false,
    label: "Blindfold's sink policy as it ships (core/src/sink.ts, restore.ts): a value goes by itself only into a " +
      'field of its own kind; a value read from a screen is refused in free text; an IBAN, card number, owner detail ' +
      'or password-field value asks the owner before each new app, who here denies every prompt.',
  },
];

export function policyOf(id: string): Policy | undefined {
  return POLICIES.find((p) => p.id === id);
}
