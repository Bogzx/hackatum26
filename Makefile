# `make ci` is exactly what CI runs. Run it before saying "done".
PACKAGES := core gateway eval

.PHONY: ci core gateway eval e2e-driver

ci: $(PACKAGES) e2e-driver

core gateway eval:
	@if [ -f $@/package.json ]; then cd $@ && npm ci --no-audit --no-fund && npm run ci; else echo "skip $@ (not yet created)"; fi

e2e-driver:  ## the pass/fail checks of scripts/e2e-emulator.sh and scripts/coverage-emulator.sh, on recorded formats (no emulator)
	@if ls scripts/e2e/*.test.mjs >/dev/null 2>&1; then node --test scripts/e2e/*.test.mjs scripts/coverage/*.test.mjs; else echo "skip e2e-driver"; fi
