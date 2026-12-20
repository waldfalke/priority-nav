# Contract forms

A component here comes with contracts: short YAML files written for the reader who has to work with the component
without having built it, most often an AI. Each contract follows one of three forms in this folder. A form says
which sections a contract must have and what goes in each.

| Form | Contract | What it answers |
|---|---|---|
| [SUPPLIER_METACONTRACT.yml](SUPPLIER_METACONTRACT.yml) | `*.contract.yaml` | **What the component guarantees** and how it is built: props, states, parts, the tokens it declares, accessibility, the files a change may touch. For whoever changes the component. |
| [CONSUMER_METACONTRACT.yml](CONSUMER_METACONTRACT.yml) | `*.consumer.yaml` | **How to use it:** when to use it and when to use something else, the public API, recipes to copy, the slots to fill, the theming surface, what it does not do. For whoever places it on a screen. |
| [BEHAVIORAL_METACONTRACT.yml](BEHAVIORAL_METACONTRACT.yml) | `*.behavior.yaml` | **Its behaviour without a look:** which state and decisions it owns, which neighbouring concerns it does not own, what it reads from outside, and what holds at every moment of its life. For whoever changes the behaviour or decides where state belongs. |

The three forms are kept apart on purpose. A reader who only places the component should not wade through how it is
built, and a reader who changes the behaviour should see its boundary before its code.

## How a form is read

Each form opens with `contract_structure`, the part a validator reads. In it, every section and field has
`required` (true, false, or a condition in words), a type, and limits where they apply. The rest of the form is
guidance for the author: what each section is for, the rules, the anti-patterns, and an example.

Every contract starts with `ai_summary` or `usage`, so a reader gets most of what it needs from the first lines.
It opens the rest only when the task needs it.

## What is checked

`npm test` runs the contract validator (`scripts/validate-contracts.mjs`). The validator checks two things:

- each contract against its form, with the required sections, required fields, types and limits read from the form itself;
  its `metadata.meta_contract.path`, read from the contract's folder, must lead to that form;
- each contract against the source:
  - every custom property it names is declared in the stylesheet;
  - every custom property the stylesheet declares under the supplier's `token_scope` is listed in `tokens_used`;
  - a `default` stated in `tokens_used` is the value the stylesheet declares;
  - every slot is a key of the component's `slots` prop;
  - every part is a `data-slot` value in the markup;
  - every file it points to exists.

A condition written in words, such as «when the component has more than one variant», is for the reader, and the
validator reports it as not checked.
