# Outreach template

Use this for the ten personalized approaches. The rule is the same one the
product follows: **do the work before making the claim.** Run Mjölnir on the
public repository, pick one real finding, and quote it. Never send a generic
message and never invent a baseline issue.

## The message

> Hi — I ran Mjölnir on `<repo>` and it found one verification step that cannot
> fail:
>
> `<path>:<line>` — `<rule title>`
> `<message>` (`measured FP <x>%, n=<n>`)
>
> The fix is `<one line>`. I am not asking you to adopt the whole tool; if the
> finding is useful, the PR gate can block only new ones. If it is a false
> positive, the issue form is the fastest way to get it demoted.
>
> — Sergey, Mjölnir

## The ten-row tracker

| #   | Repository | Why this repo | Finding sent | Reply | Outcome |
| --- | ---------- | ------------- | ------------ | ----- | ------- |
| 1   |            |               |              |       |         |
| 2   |            |               |              |       |         |
| 3   |            |               |              |       |         |
| 4   |            |               |              |       |         |
| 5   |            |               |              |       |         |
| 6   |            |               |              |       |         |
| 7   |            |               |              |       |         |
| 8   |            |               |              |       |         |
| 9   |            |               |              |       |         |
| 10  |            |               |              |       |         |

## Selection

- Public, active, and a maintainer who accepts issues.
- Prefer repositories whose CI is visible: the finding is verifiable in one
  click.
- One finding per message. A list of ten is a complaint, not a contribution.
- Do not approach a repository whose maintainer has asked not to be contacted.

## Follow-up

- A false-positive reply is a gift: ask for the snippet and open the issue
  form. If the rule is above 10% field FP, demote it in the next patch.
- A "we fixed it" reply gets a thank-you and an invitation to `ADOPTERS.md`.
  List the repository only with permission.
