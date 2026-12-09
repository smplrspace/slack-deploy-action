// Builds the Slack message for a deploy workflow run and writes it to a file for slackapi/slack-github-action to send.
//   SLACK_STATE=started          the message that opens a run (also success, failure, cancelled)
//   NEEDS_RESULTS=<results>      the end of a run: the results of the jobs it waited for, joined with commas; wins over
//                                SLACK_STATE when it is not empty
//   SLACK_PAYLOAD_FILE=<path>    where to write the payload
// A failure fails the step, so the caller's continue-on-error is what keeps a message that cannot be built from
// blocking a deploy.
import { readFileSync, writeFileSync } from 'node:fs'

import { buildPayload, stateFromResults } from './message.mjs'

const requiredEnv = (name) => {
  const value = process.env[name]
  if (!value) {
    throw new Error(`${name} is empty.`)
  }
  return value
}

try {
  const event = JSON.parse(readFileSync(requiredEnv('GITHUB_EVENT_PATH'), 'utf8'))
  const serverUrl = requiredEnv('GITHUB_SERVER_URL')
  const repository = requiredEnv('GITHUB_REPOSITORY')
  const payload = buildPayload({
    state: process.env.NEEDS_RESULTS
      ? stateFromResults(process.env.NEEDS_RESULTS.split(','))
      : requiredEnv('SLACK_STATE'),
    workflow: requiredEnv('GITHUB_WORKFLOW'),
    refName: requiredEnv('GITHUB_REF_NAME'),
    repository,
    serverUrl,
    runUrl: `${serverUrl}/${repository}/actions/runs/${requiredEnv('GITHUB_RUN_ID')}`,
    actor: requiredEnv('GITHUB_ACTOR'),
    commit: event.head_commit ?? null,
  })
  writeFileSync(requiredEnv('SLACK_PAYLOAD_FILE'), JSON.stringify(payload))
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
