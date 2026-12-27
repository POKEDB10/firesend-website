# firesend: every command in full

Short version: {{ai}}/cli. Version {{version}}.

{{commandsMd}}

## Options

| Option | Meaning |
|---|---|
{{optionsMd}}

## Sync file

`firesend sync --config firesend.yaml`. JSON with the same names works too. Unknown settings are an error. `ignore_globs` is refused; `conflict_policy`, `schedule` and `delta_sync` have no effect.

```yaml
{{yaml}}
```

## Messages

| Text | Meaning, and what to do |
|---|---|
{{errorsMd}}
