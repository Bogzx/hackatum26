#!/usr/bin/env python3
"""Regenerate sink.csv: python3 paper/data/make_sink.py (requires eval/node_modules).
Core pinned to c0b279ac2384e13b04aae609617145824c8c3e6d, including #401 owner-detail approval.
Only core/src is archived; no evaluation data is read. All values are synthetic.
"""
import csv
import io
import json
from pathlib import Path
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[2]
COMMIT = "c0b279ac2384e13b04aae609617145824c8c3e6d"
BRIDGE = r'''
import { pathToFileURL } from 'node:url';
const root = process.argv[2];
const load = async name => { const m = await import(pathToFileURL(`${root}/core/src/${name}.ts`).href); return m.default ?? m; };
const { Vault } = await load('vault');
const { Destinations, restoreType } = await load('restore');
const { FakeUserChannel } = await load('fakes/others');
const { classifyField } = await load('fieldkind');
const { sinkVerdict, detailVerdict } = await load('sink');
const fields = [
 ['iban','IBAN'], ['name','Name'], ['amount','Amount'], ['email','Email'], ['phone','Phone'],
 ['date','Date'], ['address','Address'], ['message','Message'], ['search','Search'],
 ['password','Password'], ['unknown','Document number'],
];
const values = { IBAN:'DE89370400440532013000', CARD:'4111111111111111', EMAIL:'fixture@example.test',
 PHONE:'+49 151 23456789', URL:'https://example.test/private', DATE:'2026-11-28', AMOUNT:'850.00 EUR',
 NUM:'42', TEXT:'Sample Resident', NAME:'Sample Resident', ADDRESS:'7 Fixture Lane', DETAIL:'DEMO-0001' };
const rows=[];
for (const [type,value] of Object.entries(values)) for (const [field,hint] of fields) {
 const vault=new Vault();
 const handle=type==='DETAIL' ? vault.offerDetail({kind:'detail', label:hint, value}, hint)
  : vault.handleFor(type,value,{app:'org.example.source',node:1,fieldKind:''},'rule');
 const node={id:0,role:'TextInput',text:'',hint,parent:-1,bounds:[0,0,300,50],flags:['editable']};
 const screen={kind:'ok',app:'org.example.destination',nodes:[node]};
 if(classifyField(node,screen)!==field)throw Error('field fixture does not classify as '+field);
 const user=new FakeUserChannel(false,-1);
 const r=await restoreType({type:'type',target:0,text:handle},screen,vault,user,new Destinations());
 const verdict=user.approvals.length ? 'ask' : r.kind==='ok' ? 'allow' : 'refuse';
 rows.push({value_kind:type,field_kind:field,context:type==='DETAIL'?'owner detail; exact label match':'screen read; ordinary origin',
  base_verdict:type==='DETAIL'?detailVerdict(hint,field,[hint]):sinkVerdict(type,field),verdict,
  outcome:r.kind==='ok'?'ok':r.code,prompts:user.approvals.length});
}
console.log(JSON.stringify(rows));
'''


def main():
    with tempfile.TemporaryDirectory(prefix="paper-sink-") as tmp:
        root = Path(tmp)
        archive = subprocess.check_output(["git", "archive", COMMIT, "core/src"], cwd=ROOT)
        with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
            tar.extractall(root, filter="data")
        bridge = root / "matrix.mts"
        bridge.write_text(BRIDGE)
        output = subprocess.check_output([str(ROOT / "eval/node_modules/.bin/tsx"), str(bridge), str(root)], text=True)
        rows = json.loads(output)
    target = Path(__file__).with_name("sink.csv")
    with target.open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=["commit", *rows[0]], lineterminator="\n")
        writer.writeheader()
        writer.writerows({"commit": COMMIT, **row} for row in rows)
    print(f"wrote {target}: {len(rows)} computed restore decisions")


if __name__ == "__main__":
    main()
