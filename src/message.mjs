// The Slack message for a deploy workflow run, in Slack's mrkdwn. Pure: index.mjs reads the run from the environment.
// Every value that comes from the run (commit message, ref name, actor, workflow name) is untrusted, so it goes
// through escapeSlackText before it is put in the message.
const STATES = {
  started: { emoji: '🟣', label: 'Started' },
  success: { emoji: '🟢', label: 'Success' },
  failure: { emoji: '🔴', label: 'Failure' },
  cancelled: { emoji: '🟡', label: 'Cancelled' },
}

// Slack reads & < > in a message as control characters (links, mentions); & first so the others are not escaped twice
const escapeSlackText = (text) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// a backtick in a ref name would end the code span early
const inlineCode = (text) => `\`${escapeSlackText(text).replaceAll('`', "'")}\``

// Failure if any job failed, Cancelled if any was cancelled, otherwise Success. A skipped job is neither: the loader is
// not published on branch deploys, so asking for "success" from every job would report a good branch deploy as failed.
export const stateFromResults = (results) => {
  if (results.includes('failure')) {
    return 'failure'
  }
  return results.includes('cancelled') ? 'cancelled' : 'success'
}

const pullRequestNumberFromMessage = (message) => message.match(/^Merge pull request #(\d+) /)?.[1] ?? null

const commitLines = ({ commit, serverUrl, repository }) => {
  const [firstLine, ...otherLines] = commit.message
    .trim()
    .split('\n')
    .filter((line) => line.trim() !== '')
  const shortHash = commit.id.slice(0, 7)
  return [
    `> <${serverUrl}/${repository}/commit/${commit.id}|${shortHash}> ${escapeSlackText(firstLine ?? '')}`,
    ...otherLines.map((line) => `> ${escapeSlackText(line)}`),
  ]
}

// commit is the pushed commit of a tag push, and null on a manual run, which has no commit
const buildMessage = ({ state, workflow, refName, repository, serverUrl, runUrl, actor, commit }) => {
  if (STATES[state] === undefined) {
    throw new Error(`Unknown state "${state}".`)
  }
  const { emoji, label } = STATES[state]
  const pullRequestNumber = commit === null ? null : pullRequestNumberFromMessage(commit.message)
  const links = [
    ...(pullRequestNumber === null
      ? []
      : [`<${serverUrl}/${repository}/pull/${pullRequestNumber}|Pull request #${pullRequestNumber}>`]),
    `<${runUrl}|Workflow logs>`,
  ]
  return [
    `${emoji} *${label}:* ${escapeSlackText(workflow)} ${inlineCode(refName)}`,
    ...(commit === null
      ? [`> Run manually by ${escapeSlackText(actor)}`]
      : commitLines({ commit, serverUrl, repository })),
    links.join(' · '),
  ].join('\n')
}

// links in a deploy message are to GitHub pages that Slack would otherwise expand into a preview card under it
export const buildPayload = (args) => ({ text: buildMessage(args), unfurl_links: false, unfurl_media: false })
