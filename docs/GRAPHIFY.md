# Local Graphify graph

From the repository root, run these commands once per clone with the Graphify CLI on your PATH. Skip the first command if the local graph already exists.

```sh
graphify update .
sh tools/install-graphify-hook.sh
graphify hook status
```

The installer takes only the post-commit hook from Graphify. It leaves existing hooks, branch checkout behavior and merge settings alone. Git keeps hooks local to this checkout.

After an ordinary commit, the hook refreshes changed code in the background. Check `~/.cache/graphify-rebuild.log` for progress. Set `GRAPHIFY_SKIP_HOOK=1` for a single commit to skip it. Run `/graphify . --update` in the Graphify skill to refresh document and image analysis.

Open `graphify-out/graph.html` for the viewer or read `graphify-out/GRAPH_REPORT.md`. The generated files stay out of Git. To trace a code path from the terminal, try `graphify path "PhotoSetup()" "analyze()"`.
