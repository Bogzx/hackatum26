# Blindfold agent (device)

Bundle `org.blindfold.agent`, SDK 23 (compatible 20), runtime OpenHarmony. Modules: `entry` (UIAbility +
accessibility extension `AgentAccessibility`) and `blindfold_core` (HAR holding a generated copy of `core/src`).

```bash
scripts/sync-core.sh                # copy core/src into device/blindfold_core (run before every build)
cd device
oniro-app sign                      # local signing config in build-profile.json5; do not commit it
oniro-app build --json && oniro-app app install
# then run the system_basic helper (device/helper) to enable org.blindfold.agent/AgentAccessibility;
# reinstalling the agent disables the extension, so run the helper after every install
```

Check the extension is connected: `hdc shell "hidumper -s AccessibilityManagerService -a '-c'"` shows
`client num: 1`. UI <-> extension messages are common events restricted to this bundle
(`entry/src/main/ets/bus/Bus.ets`). Platform findings: `docs/research/EMULATOR-FINDINGS.md` §3.5.
