import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Customers from "../components/Customers";
import GenericTable from "../components/GenericTable";
import { btnSecondary } from "../components/styles";
import { supabase } from "../utils/supabase";
import { TABLES } from "../lib/tables";

export default function Panel({ session }: { session: Session }) {
  // O papel vem de app_metadata, que o usuário não consegue alterar.
  // Isto só controla a interface; quem protege os dados é a RLS no banco.
  const admin = session.user.app_metadata?.role === "admin";
  const manager = session.user.app_metadata?.role === "manager";
  const [table, setTable] = useState(TABLES[0]);
  const availableTables = admin
    ? TABLES
    : manager 
      ? TABLES.filter(({ name }) => name === "film" || name === "actor" || name === "payment" || name === "rental") 
      : TABLES.filter(({ name }) => name === "film" || name === "actor");
  const selectedTable = availableTables.includes(table)
    ? table
    : availableTables[0];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="flex flex-wrap items-center justify-around gap-3 border-b border-slate-200 bg-white px-4 py-6">
        <h1 className="text-4xl font-semibold text-slate-900 text-center">DVD Rental</h1>
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <span className="text-slate-600">{session.user.email}</span>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${admin
                ? "bg-indigo-100 text-indigo-800"
                : "bg-slate-200 text-slate-700"
              }`}
          >
            {admin ? "Administrador" : manager ? "Gerente" : "Autenticado"}
          </span>
          <button
            className={btnSecondary}
            onClick={() => void supabase.auth.signOut()}
          >
            Sair
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-4 p-4 md:flex-row">
        <nav aria-label="Tabelas" className="md:w-48 md:flex-none">
          <ul className="flex flex-wrap gap-1 md:flex-col">
            {availableTables.map((tableConfig) => (
              <li key={tableConfig.name}>
                <button
                  onClick={() => setTable(tableConfig)}
                  className={`w-full rounded-md px-3 py-1.5 text-left text-sm font-medium ${tableConfig.name === selectedTable.name
                      ? "bg-indigo-700 text-white"
                      : "text-slate-700 hover:bg-slate-200"
                    }`}
                >
                  {tableConfig.name}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        <main className="min-w-0 flex-1">
          <h2 className="mb-3 text-base font-semibold text-slate-900">
            {selectedTable.name}
          </h2>
          {selectedTable.name === "customer" ? (
            <Customers admin={admin} />
          ) : (
            <GenericTable key={selectedTable.name} config={selectedTable} />
          )}
        </main>
      </div>
    </div>
  );
}
