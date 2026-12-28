import { describe, expect, it, jest } from '@jest/globals';
import { fireEvent, render } from '@testing-library/react-native';

import { Button } from '@/components/ui/Button';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light' },
}));

describe('Button', () => {
  it('renders label and handles press', async () => {
    const onPress = jest.fn();
    const { getByText } = await render(<Button label="Sign In" onPress={onPress} haptic={false} />);

    await fireEvent.press(getByText('Sign In'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('does not trigger onPress when disabled', async () => {
    const onPress = jest.fn();
    const { getByRole } = await render(
      <Button label="Sign In" disabled onPress={onPress} haptic={false} />,
    );

    await fireEvent.press(getByRole('button'));
    expect(onPress).not.toHaveBeenCalled();
  });

  it('shows spinner and suppresses press when loading', async () => {
    const onPress = jest.fn();
    const { getByTestId, queryByText } = await render(
      <Button label="Sign In" loading onPress={onPress} testID="submit" haptic={false} />,
    );

    expect(getByTestId('submit-spinner')).toBeTruthy();
    expect(queryByText('Sign In')).toBeNull();
    await fireEvent.press(getByTestId('submit'));
    expect(onPress).not.toHaveBeenCalled();
  });
});
