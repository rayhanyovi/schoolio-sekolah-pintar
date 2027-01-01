# Recording the help

The Bantuan dialog shows every guide as a moving tutorial. Those are not videos.
`record.ts` does each step in the real app with a sample school, and keeps the
first screen plus whatever changed. `components/help/Tour.tsx` plays that back
with a cursor and a camera. So text stays sharp, a guide is about 100 to 200 KB,
and after a change in the app you record again instead of filming again.

- Guides, explanations and questions: `lib/help/guides/*.ts`
- Recordings: `public/help/<guide>[-<role>]/<desktop|phone>/`
- What a guide needs in the sample school first: `setups.ts`

## Record again

You need Docker, and Chrome (set `CHROME` if it is not in the usual place).

```bash
export HELP_APPS=/tmp/schoolio-help
scripts/help/prepare.sh self_host saas demo
npx tsx scripts/help/record.ts
```

`prepare.sh` starts a throwaway database on port 55439 and builds a copy of the
app per mode. Your own `.env` and database are not touched. Run it again after
changing the app. For a few guides only, give the start of their id:

```bash
npx tsx scripts/help/record.ts users- schedules-add --device=phone
```

Set `HELP_SHEETS=/tmp/sheets` to get every screen of a recording on one sheet.
Clean up with `docker rm -f schoolio_help_db` and by deleting `$HELP_APPS`.

## Write a guide

```ts
guide("classes-add", "Membuat kelas baru", { at: "/dashboard/classes", as: "admin" },
  step("Tekan Tambah kelas.", click("Tambah kelas")),
  step("Tulis kelompoknya.", type(css("#section"), "2")),
)
```

- Write for someone who has never used it: one thing per step, and the exact word
  that is on the button.
- `roles` for who sees it, `perRole` to record it once for each role, `only` for
  one way of running Schoolio.
- `on(desktop, phone)` when the two look different. Both keep the same number of steps.
- Then record it. `tests/unit/help.unit.test.ts` fails when a recording is missing.
