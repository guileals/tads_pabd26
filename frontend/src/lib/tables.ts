export interface TableConfig {
  name: string;
  /** colunas usadas na ordenação (garantem paginação estável) */
  order: string[];
  /** lista explícita de colunas; omitida = todas (*) */
  columns?: string;
}

/**
 * Tabelas disponíveis para visualização. A tabela "staff" fica de fora de propósito:
 * ela guarda senha e foto dos funcionários. (O setup.sql também não libera acesso a ela.)
 */
export const TABLES: TableConfig[] = [
  { name: "customer", order: ["customer_id"] },
  { name: "actor", order: ["actor_id"] },
  { name: "address", order: ["address_id"] },
  { name: "category", order: ["category_id"] },
  { name: "city", order: ["city_id"] },
  { name: "country", order: ["country_id"] },
  {
    name: "film",
    order: ["film_id"],
    columns:
      "film_id,title,description,release_year,language_id,rental_duration,rental_rate,length,replacement_cost,rating,last_update",
  },
  { name: "film_actor", order: ["actor_id", "film_id"] },
  { name: "film_category", order: ["film_id", "category_id"] },
  { name: "inventory", order: ["inventory_id"] },
  { name: "language", order: ["language_id"] },
  { name: "payment", order: ["payment_id"] },
  { name: "rental", order: ["rental_id"] },
  { name: "store", order: ["store_id"] },
];
