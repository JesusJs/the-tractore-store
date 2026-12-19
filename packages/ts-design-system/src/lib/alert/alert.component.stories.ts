import { Meta, StoryObj } from '@storybook/angular';
import { AlertComponent } from './alert.component';

const meta: Meta<AlertComponent> = {
  title: 'Design System/Alert',
  component: AlertComponent,
  tags: ['autodocs'],
  argTypes: {
    severity: { control: 'select', options: ['error', 'warning', 'info'] },
  },
};

export default meta;
type Story = StoryObj<AlertComponent>;

export const ErrorWithReference: Story = {
  args: { severity: 'error', message: 'Not enough stock for this item.', traceId: '4bf92f3577b34da6' },
};

export const ErrorWithoutReference: Story = {
  args: { severity: 'error', message: 'Cannot reach the server. Check your connection and try again.' },
};

export const Warning: Story = {
  args: { severity: 'warning', message: 'Availability unavailable' },
};

export const Info: Story = {
  args: { severity: 'info', message: 'Your basket was updated.', traceId: undefined },
};
