// Confluence macro: decisions of this page, or (with filters in its settings) decisions in force like the console list.
import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Label, Select, Spinner, Textfield } from '@forge/react';
import { invoke } from '@forge/bridge';
import { Decisions } from './decisions.jsx';

function Macro() {
  const [answer, setAnswer] = useState(null);
  useEffect(() => {
    invoke('pageDecisions').then(setAnswer);
  }, []);
  if (!answer) return <Spinner />;
  return <Decisions answer={answer} empty="No decisions are linked to this page yet. Select text and use Record decision." />;
}

const KINDS = ['product', 'technical', 'process', 'intent', 'other'].map((k) => ({ label: k, value: k }));

// The macro's settings: empty shows this page's decisions; any filter shows the matching decisions in force.
function Config() {
  return (
    <>
      <Label labelFor="project">Project</Label>
      <Textfield name="project" id="project" />
      <Label labelFor="kind">Kind</Label>
      <Select name="kind" id="kind" options={KINDS} isClearable />
      <Label labelFor="q">Words</Label>
      <Textfield name="q" id="q" />
    </>
  );
}

ForgeReconciler.render(
  <React.StrictMode>
    <Macro />
  </React.StrictMode>,
);
ForgeReconciler.addConfig(<Config />);
