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

The validator selects a form by `file_suffix` and reads its `id` and `contract_structure`. The supplier
form's `id` also determines where to check token coverage and defaults. `contract_structure` records
`required` (true, false, or a condition in words), types and limits for sections and fields. The rest of the
form explains each section, its authoring rules, anti-patterns and an example.

Every contract starts with `ai_summary` or `usage`, so a reader gets most of what it needs from the first lines.
It opens the rest only when the task needs it.

## What is checked

`npm test` runs the contract validator (`scripts/validate-contracts.mjs`). The validator checks two things:

- each contract against its form, with the required sections, required fields, types and limits read from the form itself;
  its `metadata.meta_contract.path`, read from the contract's folder, must lead to that form;
- each contract against the source, read from the files directly in `registry/` (not its subfolders):
  - every custom property under the supplier's `token_scope` that a contract names anywhere, in a value or a key, is
    declared in a stylesheet;
  - every custom property the stylesheet declares under the supplier's `token_scope` has an entry in
    `tokens_used` or belongs to a family listed there (for example, `--pn-badge-*`);
  - a `default` stated in the supplier's `tokens_used` is the value the stylesheet declares;
  - every key of a contract's top-level `slots` section is a key of the component's `…Slots` type;
  - every entry of a contract's top-level `parts` list is a `data-slot` value in the markup;
  - every field the form types as `path` names a file that exists.

Slots and files named elsewhere, such as `customization.render_slots`, `component.files`, `owns_files`, `related` or
the test files under `testing`, are not checked: keep them true by hand.

A condition written in words, such as «when the component has more than one variant», is for the reader, and the
validator reports it as not checked.
