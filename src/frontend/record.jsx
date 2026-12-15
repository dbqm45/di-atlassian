// "Record decision": what was decided and why, sent to DI Decision as a draft that a person approves there.
// Used by the Jira issue action and the Confluence context menu (selected text fills "What was decided").
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Form,
  FormFooter,
  FormSection,
  Label,
  Link,
  SectionMessage,
  Select,
  Spinner,
  Stack,
  Text,
  TextArea,
  useProductContext,
} from '@forge/react';
import { invoke, view } from '@forge/bridge';

const KINDS = ['product', 'technical', 'process', 'intent', 'other'].map((k) => ({ label: k, value: k }));

function Record() {
  const context = useProductContext();
  const [start, setStart] = useState(null);
  const [statement, setStatement] = useState('');
  const [why, setWhy] = useState('');
  const [kind, setKind] = useState(KINDS[0]);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    invoke('recordStart').then((/** @type {any} */ s) => {
      setStart(s);
      setStatement(s.statement ?? '');
    });
  }, []);

  if (!start || !context) return <Spinner />;
  if (result?.draftId) {
    return (
      <Stack space="space.150">
        <SectionMessage appearance="success">
          <Text>{`Saved as draft ${result.draftId}. It becomes a decision when a person approves it in DI Decision.`}</Text>
        </SectionMessage>
        {result.approveUrl && <Link href={result.approveUrl}>Open the draft</Link>}
        {result.similar.length > 0 && <Text>{`Similar decisions in force: ${result.similar.map((d) => d.id).join(', ')}`}</Text>}
        <Button onClick={() => view.close()}>Close</Button>
      </Stack>
    );
  }

  const send = async () => {
    setSending(true);
    setResult(await invoke('recordDecision', { statement, why, kind: kind.value, siteUrl: context.siteUrl }));
    setSending(false);
  };

  return (
    <Form onSubmit={send}>
      <FormSection>
        {result?.error && (
          <SectionMessage appearance="error">
            <Text>{result.error}</Text>
          </SectionMessage>
        )}
        <Label labelFor="statement">What was decided</Label>
        <TextArea id="statement" value={statement} maxLength={500} onChange={(e) => setStatement(e.target.value)} />
        <Label labelFor="why">Why</Label>
        <TextArea id="why" value={why} maxLength={2000} onChange={(e) => setWhy(e.target.value)} />
        <Label labelFor="kind">Kind</Label>
        <Select id="kind" options={KINDS} value={kind} onChange={(v) => setKind(v)} />
        <Text>The draft links back to this {start.where === 'jira' ? 'issue' : 'page'}. Nothing is final until it is approved in DI Decision.</Text>
      </FormSection>
      <FormFooter>
        <Button appearance="subtle" onClick={() => view.close()}>
          Cancel
        </Button>
        <Button appearance="primary" type="submit" isDisabled={sending || !statement.trim() || !why.trim()}>
          Save as draft
        </Button>
      </FormFooter>
    </Form>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <Record />
  </React.StrictMode>,
);
