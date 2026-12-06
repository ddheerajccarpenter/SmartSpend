import { it } from "vite-plus/test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
// Run against an isolated in-memory PostgreSQL engine; never connects to a hosted account.
const modulePath = process.env.SMARTSPEND_PGLITE_MODULE;
it.skipIf(!modulePath)(
	"enforces atomic financial writes and two-user RLS",
	async () => {
		const { PGlite } = await import(/* @vite-ignore */ modulePath!);
		const db = new PGlite();
		const a = crypto.randomUUID(),
			b = crypto.randomUUID(),
			id = crypto.randomUUID();
		const sql = async (s: string, params: unknown[] = []) => (await db.query(s, params)).rows;
		await db.exec(`create schema auth; create role anon; create role authenticated; create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select current_setting('app.uid',true)::uuid$$;
grant usage on schema auth to authenticated;`);
		for (const file of ["first", "second"])
			await db.exec(
				readFileSync("sql/" + file + ".sql", "utf8").replace(
					"CREATE EXTENSION IF NOT EXISTS pgcrypto;",
					"",
				),
			);
		await sql("insert into auth.users values ($1),($2)", [a, b]);
		await db.exec("set role authenticated");
		const user = async (uid: string) => sql("select set_config('app.uid',$1,false)", [uid]);
		await user(a);
		const batch = [
			{ amountMinor: 8400, description: "Bus", expenseDate: "2026-12-06", category: "Transport" },
			{ amountMinor: 4500, description: "Cab", expenseDate: "2026-12-06", category: "Transport" },
		];
		const save = (key = id, h = "a", rows = batch) =>
			sql("select public.record_expense_batch($1,$2,'ai_text',$3)", [
				key,
				h.repeat(64),
				JSON.stringify(rows),
			]);
		const undo = () => sql("select public.undo_expense_batch($1)", [id]);
		const total = async () =>
			Number((await sql("select coalesce(sum(amount_minor),0) as n from expenses"))[0].n);
		await sql(
			"insert into monthly_budgets(user_id,period_month,amount_minor) values ($1,'2026-12-01',1000000)",
			[a],
		);
		await sql(
			"insert into commitments(user_id,name,category,period_month,due_date,amount_minor) values ($1,'Rent','Housing','2026-12-01','2026-12-08',5000)",
			[a],
		);
		await save();
		await save();
		assert.equal(await total(), 12900);
		await assert.rejects(save(id, "b"));
		await assert.rejects(
			save(crypto.randomUUID(), "a", [batch[0], { ...batch[1], amountMinor: -1 }]),
		);
		assert.equal(await total(), 12900);
		const bus = (await sql("select id from expenses where description='Bus'"))[0].id;
		await user(b);
		for (const table of ["expenses", "monthly_budgets", "commitments"])
			assert.equal((await sql("select * from " + table)).length, 0);
		assert.equal(
			(await sql("update expenses set amount_minor=1 where id=$1 returning id", [bus])).length,
			0,
		);
		assert.equal((await sql("delete from expenses where id=$1 returning id", [bus])).length, 0);
		await assert.rejects(undo());
		await assert.rejects(
			sql(
				"insert into expenses(user_id,amount_minor,category,expense_date) values($1,1,'Food',current_date)",
				[a],
			),
		);
		await user(a);
		await sql("update expenses set amount_minor=5000 where description='Cab'");
		assert.equal(await total(), 13400);
		await sql("update expenses set expense_date='2027-01-01' where id=$1", [bus]);
		assert.equal(
			Number(
				(
					await sql("select sum(amount_minor) as n from expenses where expense_date='2026-12-06'")
				)[0].n,
			),
			5000,
		);
		const commitment = (await sql("select id from commitments"))[0].id;
		const cab = (await sql("select id from expenses where description='Cab'"))[0].id;
		await sql("select pay_commitment($1,null,$2)", [commitment, cab]);
		assert.equal(await total(), 13400);
		await assert.rejects(undo());
		assert.equal(await total(), 13400);
		await sql("select unpay_commitment($1,false)", [commitment]);
		await sql("delete from expenses where id=$1", [bus]);
		assert.equal(await total(), 5000);
		await undo();
		await undo();
		await save();
		assert.equal(await total(), 0);
		await db.close();
	},
	30000,
);
