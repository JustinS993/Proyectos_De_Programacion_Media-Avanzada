import test from 'node:test';
import assert from 'node:assert/strict';
import { calculateTotals, formatCategoryLabel, loadTransactions, saveTransactions } from '../src/finance.ts';

const transactions = [
  { id: '1', type: 'income', category: 'Salario', description: 'Pago', amount: 1200, date: '2026-12-01' },
  { id: '2', type: 'expense', category: 'Comida', description: 'Mercado', amount: 75, date: '2026-12-02' },
  { id: '3', type: 'expense', category: 'Transporte', description: 'Bus', amount: 25, date: '2026-12-03' },
];

test('calcula ingresos y gastos, incluso con una lista vacía', () => {
  assert.deepEqual(calculateTotals(transactions), { income: 1200, expenses: 100 });
  assert.deepEqual(calculateTotals([]), { income: 0, expenses: 0 });
});

test('normaliza el porcentaje opcional de las etiquetas del gráfico', () => {
  assert.equal(formatCategoryLabel('Comida', 0.25), 'Comida 25%');
  assert.equal(formatCategoryLabel('Comida', undefined), 'Comida 0%');
  assert.equal(formatCategoryLabel('Comida', Number.NaN), 'Comida 0%');
});

test('persiste y recupera las transacciones', () => {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };

  saveTransactions(storage, transactions);
  assert.deepEqual(loadTransactions(storage), transactions);
});

test('ignora datos persistidos inválidos', () => {
  const storage = { getItem: () => '{mal json' };
  assert.equal(loadTransactions(storage), null);
});
