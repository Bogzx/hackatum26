# Blindfold setup helper

Bundle `org.blindfold.helper`. The Oniro emulator has no settings page or shell command that turns on an
accessibility extension, and `accessibility.config.enableAbility` is a system API. This small app is signed
`system_basic` with `WRITE_ACCESSIBILITY_CONFIG` and `READ_ACCESSIBILITY_CONFIG`; on launch it enables every
accessibility extension of `org.blindfold.agent` with the capabilities that extension declares, waits until the
system lists it as enabled, and shows the result. An extension that is already on is turned off first, because
after an agent reinstall the system can keep it connected with no capabilities (every read then fails with
9300003). It enables nothing else, so other apps cannot use it to turn on
their own services. The emulator forgets the enabled state when it restarts: run the helper again
(`scripts/install-demo.sh` does).

The project has no signing config on purpose: it builds unsigned and the HAP is signed afterwards, so no tracked
file changes.

```bash
scripts/build-haps.sh helper              # -> dist/helper.hap, signed system_basic
scripts/install-demo.sh --serial 127.0.0.1:55557
```

Each run logs one line, e.g. `BlindfoldHelper: result=enabled code=0 ids=org.blindfold.agent/AgentA11y`
(`result` is `enabled`, `not_installed` or `failed`; `code` is the system error code, -1 if the extension never
appeared in the enabled list).

On-device tests (`entry/src/ohosTest`, one per decision the helper makes):

```bash
cd device/helper
oniro-app test                            # builds both HAPs; the install fails because they are unsigned
for h in entry/build/default/outputs/default/entry-default entry/build/default/outputs/ohosTest/entry-ohosTest; do
  oniro-app sign --hap $h-unsigned.hap --apl system_basic \
    --acls ohos.permission.WRITE_ACCESSIBILITY_CONFIG,ohos.permission.READ_ACCESSIBILITY_CONFIG
done
oniro-app test --no-build
```
