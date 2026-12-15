// Admin page (Jira and Confluence): the DI Decision address and the personal token. The token is written once and
// never shown back; the page only says whether one is saved.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, {
  Button,
  Form,
  FormFooter,
  FormSection,
  Heading,
  Label,
  SectionMessage,
  Spinner,
  Text,
  Textfield,
} from '@forge/react';
import { invoke } from '@forge/bridge';

function Settings() {
  const [saved, setSaved] = useState(null);
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [message, setMessage] = useState(null);

  useEffect(() => {
    invoke('getSettings').then((/** @type {any} */ s) => {
      setSaved(s);
      setUrl(s.url ?? '');
    });
  }, []);
  if (!saved) return <Spinner />;

  const save = async () => {
    const answer = /** @type {any} */ (await invoke('saveSettings', { url, token }));
    setToken('');
    if (answer.error) return setMessage({ appearance: 'error', text: answer.error });
    setSaved(answer);
    setMessage({ appearance: 'success', text: 'Saved.' });
  };

  return (
    <Form onSubmit={save}>
      <Heading as="h2">DI Decision</Heading>
      <FormSection>
        {message && (
          <SectionMessage appearance={message.appearance}>
            <Text>{message.text}</Text>
          </SectionMessage>
        )}
        <Text>
          The address of DI Decision (the same as its MCP address, without /mcp) and a personal token issued on its
          Connect page with the draft scope. People who see an issue or a page see the decisions linked to it; their
          drafts are saved under the token's person and approved in DI Decision.
        </Text>
        <Label labelFor="url">DI Decision address</Label>
        <Textfield id="url" value={url} placeholder="https://pdi.example.com" onChange={(e) => setUrl(e.target.value)} />
        <Label labelFor="token">Personal token</Label>
        <Textfield
          id="token"
          type="password"
          value={token}
          placeholder={saved.hasToken ? 'A token is saved — type a new one to replace it' : 'pdi_pat_…'}
          onChange={(e) => setToken(e.target.value)}
        />
      </FormSection>
      <FormFooter>
        <Button appearance="primary" type="submit" isDisabled={!url.trim() || !token.trim()}>
          Save
        </Button>
      </FormFooter>
    </Form>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <Settings />
  </React.StrictMode>,
);
