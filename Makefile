# `make ci` is exactly what CI runs. Run it before saying "done".
PACKAGES := core gateway

.PHONY: ci core gateway

ci: $(PACKAGES)

core gateway:
	@if [ -f $@/package.json ]; then cd $@ && npm ci --no-audit --no-fund && npm run ci; else echo "skip $@ (not yet created)"; fi
