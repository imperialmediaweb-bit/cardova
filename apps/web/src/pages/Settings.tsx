import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { useNavigate } from 'react-router-dom';
import { User, Lock, Trash2, Shield, LogOut } from 'lucide-react';
import Navbar from '../components/layout/Navbar';
import Input from '../components/ui/Input';
import Button from '../components/ui/Button';
import FormError from '../components/ui/FormError';
import { settingsApi } from '../api/settings';
import { getErrorMessage } from '../api/errors';
import { useAuthStore } from '../stores/authStore';
import toast from 'react-hot-toast';

export default function Settings() {
  const { user, updateUser, logout } = useAuthStore();
  const navigate = useNavigate();

  // Profile
  const [name, setName] = useState(user?.name || '');
  const [email, setEmail] = useState(user?.email || '');
  const [profileSaving, setProfileSaving] = useState(false);

  // The user loads after a page refresh; fill the form once it arrives.
  // Keyed on the id so later profile updates don't overwrite what is being typed.
  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setEmail(user.email || '');
    }
  }, [user?.id]);

  // Password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);

  // Delete
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteProblem, setDeleteProblem] = useState<string | null>(null);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const emailChanged = email !== user?.email;
      const res = await settingsApi.updateProfile({ name, email });
      updateUser(res.data.data);
      if (emailChanged) {
        // The current address stays in use until the new one is confirmed.
        setEmail(res.data.data.email);
        toast.success(`Open the link we sent to ${email} to finish the change.`, {
          duration: 8000,
        });
      } else {
        toast.success('Profile updated');
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update profile'));
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCancelEmailChange = async () => {
    try {
      const res = await settingsApi.cancelEmailChange();
      updateUser({ pendingEmail: null });
      toast.success(res.data.data.message);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to cancel the change'));
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setPasswordSaving(true);
    try {
      await settingsApi.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password changed. You will be logged out shortly.');
      setTimeout(() => {
        logout();
        navigate('/login');
      }, 1500);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to change password'));
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleteProblem(null);
    if (!deletePassword) {
      setDeleteProblem('Enter your password');
      return;
    }
    if (deleteConfirm !== 'DELETE') {
      setDeleteProblem('Type DELETE in capital letters to confirm');
      return;
    }
    if (
      !window.confirm(
        'This will permanently delete your account and all data. This cannot be undone. Continue?',
      )
    ) {
      return;
    }
    setDeleting(true);
    try {
      await settingsApi.deleteAccount(deletePassword);
      toast.success('Account deleted');
      logout();
      navigate('/');
    } catch (err) {
      setDeleteProblem(getErrorMessage(err, 'Failed to delete account'));
    } finally {
      setDeleting(false);
    }
  };

  const handleRevokeAll = async () => {
    try {
      await settingsApi.revokeAllSessions();
      toast.success('All sessions revoked. Please log in again.');
      logout();
      navigate('/login');
    } catch {
      toast.error('Failed to revoke sessions');
    }
  };

  return (
    <>
      <Helmet>
        <title>Settings — Cardova</title>
      </Helmet>
      <Navbar />

      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        <h1 className="font-board text-3xl font-bold uppercase tracking-[0.06em] text-zinc-100 mb-8">
          Account Settings
        </h1>

        {/* Profile */}
        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-brass-500/20 flex items-center justify-center">
              <User className="w-5 h-5 text-brass-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Profile</h2>
              <p className="text-sm text-zinc-500">Update your personal information</p>
            </div>
          </div>

          <form onSubmit={handleUpdateProfile} className="space-y-4">
            <Input label="Name" value={name} onChange={(e) => setName(e.target.value)} required />
            <Input
              label="Email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              helperText="A new address is used only after you confirm it"
              required
            />
            {user?.pendingEmail && (
              <div className="p-3 bg-brass-500/10 border border-brass-500/30 rounded-lg text-sm text-zinc-300">
                Waiting for you to open the link sent to{' '}
                <span className="font-medium break-all">{user.pendingEmail}</span>. Until then you
                log in with {user.email}.{' '}
                <button
                  type="button"
                  onClick={handleCancelEmailChange}
                  className="text-brass-400 hover:text-brass-300 font-medium"
                >
                  Cancel the change
                </button>
              </div>
            )}
            <Button type="submit" isLoading={profileSaving}>
              Save Changes
            </Button>
          </form>
        </section>

        {/* Password */}
        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-yellow-500/20 flex items-center justify-center">
              <Lock className="w-5 h-5 text-yellow-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Change Password</h2>
              <p className="text-sm text-zinc-500">Update your password</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="space-y-4">
            <Input
              label="Current Password"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
            <Input
              label="New Password"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              helperText="At least 8 characters, 1 uppercase, 1 number"
              required
            />
            <Input
              label="Confirm New Password"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
            <Button type="submit" isLoading={passwordSaving}>
              Change Password
            </Button>
          </form>
        </section>

        {/* Sessions */}
        <section className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 flex items-center justify-center">
              <Shield className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-zinc-100">Security</h2>
              <p className="text-sm text-zinc-500">Manage your active sessions</p>
            </div>
          </div>

          <Button variant="secondary" onClick={handleRevokeAll}>
            <LogOut className="w-4 h-4 mr-2" />
            Sign Out All Devices
          </Button>
        </section>

        {/* Danger Zone */}
        <section className="bg-zinc-900/50 border border-red-900/50 rounded-2xl p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-red-500/20 flex items-center justify-center">
              <Trash2 className="w-5 h-5 text-red-400" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-red-400">Danger Zone</h2>
              <p className="text-sm text-zinc-500">Permanently delete your account and all data</p>
            </div>
          </div>

          <div className="space-y-4">
            <Input
              label="Enter your password"
              type="password"
              value={deletePassword}
              onChange={(e) => setDeletePassword(e.target.value)}
              placeholder="Your current password"
            />
            <Input
              label='Type "DELETE" to confirm'
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE"
            />
            <FormError message={deleteProblem} />
            <Button
              variant="secondary"
              onClick={handleDeleteAccount}
              isLoading={deleting}
              className="!border-red-800 !text-red-400 hover:!bg-red-950"
            >
              <Trash2 className="w-4 h-4 mr-2" />
              Delete My Account
            </Button>
          </div>
        </section>
      </div>
    </>
  );
}
