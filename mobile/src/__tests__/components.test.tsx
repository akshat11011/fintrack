import { render, screen, userEvent } from '@testing-library/react-native';
import { Provider } from 'react-redux';
import { store } from '../store';
import { BudgetBar } from '../components/charts';
import { TransactionRow } from '../components/TransactionRow';
import type { Transaction } from '../types';

// Components read the theme from Redux, so render them inside the Provider.
const renderWithStore = (ui: React.ReactElement) => render(<Provider store={store}>{ui}</Provider>);

describe('BudgetBar', () => {
  it('shows spent vs limit', async () => {
    await renderWithStore(<BudgetBar category="Food" spent={400} limit={1000} percent={40} />);
    expect(screen.getByText('Food')).toBeOnTheScreen();
    expect(screen.queryByText(/Over by/)).toBeNull();
  });

  it('warns when over budget', async () => {
    await renderWithStore(<BudgetBar category="Food" spent={1250} limit={1000} percent={125} />);
    expect(screen.getByText(/Over by/)).toBeOnTheScreen();
  });
});

describe('TransactionRow', () => {
  const tx: Transaction = {
    id: '1', type: 'expense', amount: 450, category: 'Food', note: 'Team lunch',
    date: Date.now(), createdAt: 0, updatedAt: 0, deleted: false,
  };

  it('shows the note, category and a signed amount', async () => {
    await renderWithStore(<TransactionRow item={tx} onPress={jest.fn()} />);
    expect(screen.getByText('Team lunch')).toBeOnTheScreen();
    expect(screen.getByText('Food')).toBeOnTheScreen();
    expect(screen.getByText(/^−/)).toBeOnTheScreen();
  });

  it('calls onPress with the transaction', async () => {
    const onPress = jest.fn();
    await renderWithStore(<TransactionRow item={tx} onPress={onPress} />);
    await userEvent.setup().press(screen.getByLabelText(/Food expense/));
    expect(onPress).toHaveBeenCalledWith(tx);
  });
});
