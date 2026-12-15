// Jira issue panel: decisions linked to the issue (by its link or its key in the decision).
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Spinner } from '@forge/react';
import { invoke } from '@forge/bridge';
import { Decisions } from './decisions.jsx';

function Panel() {
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    invoke('issueDecisions').then(setAnswer);
  }, []);
  if (!answer) return <Spinner />;
  return <Decisions answer={answer} empty="No decisions are linked to this issue yet. Use Record decision in the issue menu." />;
}

ForgeReconciler.render(
  <React.StrictMode>
    <Panel />
  </React.StrictMode>,
);
