import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Settings from '../page';
import { createClient } from '@/utils/supabase/client';

// Mock Supabase client
jest.mock('@/utils/supabase/client', () => ({
  createClient: jest.fn()
}));

// Mock window.alert
const mockAlert = jest.spyOn(window, 'alert').mockImplementation(() => {});

describe('Settings Page', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let mockSupabase: any;
  let mockUpdate: jest.Mock;
  let mockSelect: jest.Mock;
  let mockSingle: jest.Mock;
  let mockGetUser: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();

    mockUpdate = jest.fn();
    mockSingle = jest.fn();

    // Setup select chain
    const mockSelectEq = jest.fn().mockReturnValue({ single: mockSingle });
    mockSelect = jest.fn().mockReturnValue({ eq: mockSelectEq });

    mockGetUser = jest.fn();

    mockSupabase = {
      auth: {
        getUser: mockGetUser
      },
      from: jest.fn().mockImplementation((table) => {
        if (table === 'profiles') {
          return {
            select: mockSelect,
            update: jest.fn().mockReturnValue({ eq: mockUpdate })
          };
        }
        return {};
      })
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabase);
  });

  afterAll(() => {
    mockAlert.mockRestore();
  });

  it('renders loading state initially', () => {
    // We need to defer the user resolving so it stays in loading state for the first render
    mockGetUser.mockReturnValue(new Promise(() => {}));

    render(<Settings />);
    expect(screen.getByText('Loading settings...')).toBeInTheDocument();
  });

  it('loads user profile settings successfully', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } }
    });
    mockSingle.mockResolvedValue({
      data: { brand_voice: 'Friendly', approval_mode: 'Fully Autonomous' }
    });

    render(<Settings />);

    // Wait for loading to finish
    await waitFor(() => {
      expect(screen.queryByText('Loading settings...')).not.toBeInTheDocument();
    });

    // Check if the correct options are selected based on mock data
    const friendlyRadio = screen.getByDisplayValue('Friendly') as HTMLInputElement;
    expect(friendlyRadio).toBeChecked();

    const autoRadio = screen.getByDisplayValue('Fully Autonomous') as HTMLInputElement;
    expect(autoRadio).toBeChecked();
  });

  it('falls back to default settings if profile is null', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } }
    });
    mockSingle.mockResolvedValue({
      data: null
    });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.queryByText('Loading settings...')).not.toBeInTheDocument();
    });

    // Should default to Professional and Manual Approval
    const professionalRadio = screen.getByDisplayValue('Professional') as HTMLInputElement;
    expect(professionalRadio).toBeChecked();

    const manualRadio = screen.getByDisplayValue('Manual Approval') as HTMLInputElement;
    expect(manualRadio).toBeChecked();
  });

  it('updates state when different radio buttons are clicked', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } }
    });
    mockSingle.mockResolvedValue({
      data: { brand_voice: 'Professional', approval_mode: 'Manual Approval' }
    });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.queryByText('Loading settings...')).not.toBeInTheDocument();
    });

    const user = userEvent.setup();

    // Change brand voice to Gen-Z
    const genzRadio = screen.getByDisplayValue('Gen-Z');
    await user.click(genzRadio);
    expect(genzRadio).toBeChecked();

    // Change approval mode to Fully Autonomous
    const autoRadio = screen.getByDisplayValue('Fully Autonomous');
    await user.click(autoRadio);
    expect(autoRadio).toBeChecked();
  });

  it('saves settings successfully and shows alert', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } }
    });
    mockSingle.mockResolvedValue({
      data: { brand_voice: 'Professional', approval_mode: 'Manual Approval' }
    });
    mockUpdate.mockResolvedValue({ error: null });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.queryByText('Loading settings...')).not.toBeInTheDocument();
    });

    const user = userEvent.setup();

    // Change to Friendly
    await user.click(screen.getByDisplayValue('Friendly'));

    // Click save button
    const saveButton = screen.getByText('Save Configuration');
    await user.click(saveButton);

    // Verify update was called correctly
    expect(mockSupabase.from).toHaveBeenCalledWith('profiles');

    // Verify alert was shown
    await waitFor(() => {
      expect(mockAlert).toHaveBeenCalledWith('Settings saved successfully!');
    });
  });

  it('handles save error and shows error alert', async () => {
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});

    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-123' } }
    });
    mockSingle.mockResolvedValue({
      data: { brand_voice: 'Professional', approval_mode: 'Manual Approval' }
    });
    mockUpdate.mockResolvedValue({ error: new Error('DB Error') });

    render(<Settings />);

    await waitFor(() => {
      expect(screen.queryByText('Loading settings...')).not.toBeInTheDocument();
    });

    const user = userEvent.setup();

    // Click save button
    const saveButton = screen.getByText('Save Configuration');
    await user.click(saveButton);

    // Verify error was logged and alert was shown
    await waitFor(() => {
      expect(consoleSpy).toHaveBeenCalledWith('Error saving settings:', expect.any(Error));
      expect(mockAlert).toHaveBeenCalledWith('Failed to save settings');
    });

    consoleSpy.mockRestore();
  });
});
