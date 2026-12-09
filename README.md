# slack-deploy-action

Posts a deploy workflow's Started message and its end state to a Slack incoming webhook. Used by the deploy workflows
of Smplrspace's repositories. The message builder is in `src/`; Slack's official action
(`slackapi/slack-github-action`) does the sending.

The message shows the state, the workflow and tag, the commit with its message and the pull request it merged (from
"Merge pull request #N"), and a link to the workflow logs. A manual run has no commit and shows who started it. Commit
message, ref name, workflow name and actor are escaped, so they cannot inject Slack mentions or links.

## Use

Best effort: a Slack failure must never block or redden a deploy, so the step is `continue-on-error`.

```yaml
jobs:
  prepare:
    runs-on: ubuntu-latest
    steps:
      - uses: smplrspace/slack-deploy-action@v1
        continue-on-error: true
        with:
          webhook-url: ${{ secrets.SLACK_DEVS_WEBHOOK_URL }}
          state: started

  notification:
    if: always()
    needs: [prepare, deploy]
    continue-on-error: true
    runs-on: ubuntu-latest
    steps:
      - uses: smplrspace/slack-deploy-action@v1
        with:
          webhook-url: ${{ secrets.SLACK_DEVS_WEBHOOK_URL }}
          needs-results: ${{ join(needs.*.result, ',') }}
```

List every job of the workflow in `needs`: the end state is Failure if any failed, Cancelled if any was cancelled,
otherwise Success. A skipped job counts as neither.

## Release

Callers pin `@v1`. Tag each release `v1.x.y` and move the `v1` tag to it:

```bash
git tag v1.x.y && git tag -f v1 && git push origin v1.x.y && git push -f origin v1
```

The repo is public, so public repositories can use it too. It holds no secrets: the webhook URL comes in as an input
from the calling workflow.
