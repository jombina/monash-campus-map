# Fallbacks

One module per feature. Each exposes a function producing a prepared answer used
when the corresponding ILMU call fails or times out, so the endpoint still returns
a usable response instead of a hard 5xx.
