// The list both the Jira panel and the Confluence macro show.
import React from 'react';
import { Inline, Link, Lozenge, SectionMessage, Stack, Text } from '@forge/react';

export function Decisions({ answer, empty }) {
  if (answer.error) {
    return (
      <SectionMessage appearance="warning">
        <Text>{answer.error}</Text>
      </SectionMessage>
    );
  }
  const { decisions, drafts, count, console: consoleUrl } = answer;
  return (
    <Stack space="space.150">
      {decisions.length === 0 && drafts.length === 0 && <Text>{empty}</Text>}
      {decisions.map((d) => (
        <Stack key={d.id} space="space.050">
          <Inline space="space.100" alignBlock="center">
            <Lozenge appearance="success">{d.id}</Lozenge>
            {d.url ? <Link href={d.url}>{d.statement}</Link> : <Text>{d.statement}</Text>}
          </Inline>
          <Text>{[d.decidedAt, d.decidedBy].filter(Boolean).join(' · ')}</Text>
        </Stack>
      ))}
      {drafts.map((d) => (
        <Inline key={d.id} space="space.100" alignBlock="center">
          <Lozenge appearance="moved">{`${d.id} waiting`}</Lozenge>
          {d.url ? <Link href={d.url}>{d.statement}</Link> : <Text>{d.statement}</Text>}
        </Inline>
      ))}
      {count > decisions.length && <Text>{`Showing ${decisions.length} of ${count}.`}</Text>}
      {consoleUrl && <Link href={consoleUrl}>All decisions in DI Decision</Link>}
    </Stack>
  );
}
