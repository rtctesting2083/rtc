import React, { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { Shield, Clock, RefreshCw, CheckCircle2, AlertCircle, Users, Key } from 'lucide-react';
import { useCompany } from '../../../context/CompanyContext';
import { useModal } from '../../../context/ModalContext';
import { PERMISSION_VIEWS, ALL_PERMISSION_KEYS } from '../../../utils/constants';

export function UserManagementSettingsPage() {
  const {
    roles,
    users,
    findRole,
    addRole,
    updateRole,
    deleteRole,
    addUser,
    updateUser,
    deleteUser,
    refreshRoles,
    refreshUsers,
  } = useCompany();
  const { openModal, closeModal } = useModal();

  const [isRefreshing, setIsRefreshing] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const showFeedback = (msg, type = 'success') => {
    setFeedback({ msg, type });
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    try {
      if (refreshRoles) await refreshRoles();
      if (refreshUsers) await refreshUsers();
      showFeedback('Roles & Users refreshed from Cloudflare D1');
    } catch (err) {
      showFeedback('Failed to refresh from D1', 'error');
    } finally {
      setIsRefreshing(false);
    }
  };

  // Roles
  const handleOpenAddRole = () => {
    openModal(
      'Add Role',
      <RoleModal
        onSave={async (name, perms) => {
          await addRole(name, perms);
          showFeedback(`Role "${name}" created and synced with D1`);
        }}
        onClose={closeModal}
      />
    );
  };

  const handleOpenEditRole = (role) => {
    openModal(
      `Edit Role — ${role.name}`,
      <RoleModal
        initialRole={role}
        onSave={async (name, perms) => {
          await updateRole(role.id, name, perms);
          showFeedback(`Role "${name}" updated in Cloudflare D1`);
        }}
        onClose={closeModal}
      />
    );
  };

  const handleDeleteRole = async (role) => {
    if (role.name.toLowerCase() === 'admin' || role.is_system) {
      alert('The primary Administrator role is protected and cannot be deleted.');
      return;
    }
    if (window.confirm(`Delete role "${role.name}" from Cloudflare D1?`)) {
      await deleteRole(role.id);
      showFeedback(`Role "${role.name}" deleted from D1`);
    }
  };

  // Staff Users
  const handleOpenAddUser = () => {
    openModal(
      'Add Staff User',
      <UserModal
        roles={roles}
        onSave={async (data) => {
          await addUser(data);
          showFeedback(`Staff user "${data.name}" added to Cloudflare D1`);
        }}
        onClose={closeModal}
      />
    );
  };

  const handleOpenEditUser = (user) => {
    openModal(
      `Edit User — ${user.name}`,
      <UserModal
        initialUser={user}
        roles={roles}
        onSave={async (data) => {
          await updateUser(user.id, data);
          showFeedback(`User "${user.name}" updated in Cloudflare D1`);
        }}
        onClose={closeModal}
      />
    );
  };

  const handleOpenResetPw = (user) => {
    openModal(
      `Reset Password — ${user.name}`,
      <ResetStaffPwModal
        user={user}
        onReset={async (userId, data) => {
          await updateUser(userId, data);
          showFeedback(`Password updated for "${user.name}" in D1`);
        }}
        onClose={closeModal}
      />
    );
  };

  const handleToggleUserActive = async (user) => {
    const nextActive = user.active === false;
    await updateUser(user.id, { active: nextActive });
    showFeedback(`User "${user.name}" ${nextActive ? 'enabled' : 'disabled'} in D1`);
  };

  const handleDeleteUser = async (user) => {
    if (window.confirm(`Are you sure you want to delete staff user "${user.name}"? This will permanently remove their login from Cloudflare D1.`)) {
      if (deleteUser) {
        await deleteUser(user.id);
        showFeedback(`User "${user.name}" deleted from Cloudflare D1`);
      }
    }
  };

  return (
    <div>
      <div className="view-head" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <h1>User & Role Management</h1>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '11px', background: '#ecfdf5', color: '#047857', padding: '3px 10px', borderRadius: '12px', border: '1px solid #a7f3d0', fontWeight: 600 }}>
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span>
            CLOUDFLARE D1 SYNCHRONIZED
          </span>
        </div>
        <button
          type="button"
          className="btn-secondary"
          onClick={handleManualRefresh}
          disabled={isRefreshing}
          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', padding: '6px 12px' }}
        >
          <RefreshCw size={13} className={isRefreshing ? 'spin' : ''} />
          {isRefreshing ? 'Syncing D1...' : 'Sync with D1'}
        </button>
      </div>

      {feedback && (
        <div
          style={{
            marginTop: '12px',
            padding: '10px 16px',
            borderRadius: '8px',
            background: feedback.type === 'error' ? '#fef2f2' : '#f0fdf4',
            border: `1px solid ${feedback.type === 'error' ? '#fecaca' : '#bbf7d0'}`,
            color: feedback.type === 'error' ? '#991b1b' : '#166534',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          {feedback.type === 'error' ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{feedback.msg}</span>
        </div>
      )}

      <div className="banner" style={{ marginTop: '12px' }}>
        Create staff logins with specific roles so each employee only sees what their job requires. The company owner login retains full access. All users and roles are persisted in the Cloudflare D1 database.
      </div>

      {/* Inactivity Security Policy Banner */}
      <div
        style={{
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          padding: '12px 18px',
          marginTop: '12px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              background: '#fef2f2',
              color: '#dc2626',
              borderRadius: '50%',
              width: '32px',
              height: '32px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Clock size={16} />
          </div>
          <div>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
              Inactivity Auto-Logout Policy
            </div>
            <div style={{ fontSize: '12px', color: '#64748b' }}>
              System automatically logs out idle users after 10 minutes of inactivity for security.
            </div>
          </div>
        </div>

        <NavLink
          to="/company/settings/security"
          style={{
            background: '#ffffff',
            border: '1px solid #cbd5e1',
            color: '#dc2626',
            fontSize: '12px',
            fontWeight: 700,
            padding: '6px 12px',
            borderRadius: '6px',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
          }}
        >
          <Shield size={13} />
          <span>Configure Security Settings ➔</span>
        </NavLink>
      </div>

      {/* Roles Section */}
      <div className="view-head" style={{ marginTop: '24px' }}>
        <h2>Roles</h2>
        <button type="button" className="btn-primary" onClick={handleOpenAddRole}>
          + Add role
        </button>
      </div>

      <table>
        <thead>
          <tr>
            <th>Role Name</th>
            <th>Granted Permissions</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {roles.map((r) => (
            <tr key={r.id}>
              <td>
                <b>{r.name}</b>
                {r.is_system && (
                  <span style={{ marginLeft: '8px', fontSize: '10.5px', background: '#f1f5f9', color: '#475569', padding: '2px 6px', borderRadius: '4px', fontWeight: 600 }}>
                    System
                  </span>
                )}
              </td>
              <td>
                {r.permissions.length === ALL_PERMISSION_KEYS.length ? (
                  <span className="pill pill-active">Full Access (All Sections)</span>
                ) : (
                  <span className="muted">{r.permissions.length} sections allowed</span>
                )}
              </td>
              <td>
                <div className="row-actions">
                  <button type="button" className="btn-secondary" onClick={() => handleOpenEditRole(r)}>
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn-danger-text"
                    disabled={r.name.toLowerCase() === 'admin' || r.is_system}
                    onClick={() => handleDeleteRole(r)}
                    style={{ opacity: (r.name.toLowerCase() === 'admin' || r.is_system) ? 0.4 : 1 }}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {roles.length === 0 && (
            <tr>
              <td colSpan="3" className="table-empty">
                No roles defined.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {/* Staff Users Section */}
      <div className="view-head" style={{ marginTop: '36px' }}>
        <h2>Staff Users</h2>
        <button type="button" className="btn-primary" onClick={handleOpenAddUser}>
          + Add user
        </button>
      </div>

      <table>
        <thead>
          <tr>
            <th>Name</th>
            <th>Login Username</th>
            <th>Role</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          {users.map((u) => {
            const role = findRole(u.role_id);
            return (
              <tr key={u.id}>
                <td>
                  <b>{u.name}</b>
                  {u.email && <div style={{ fontSize: '11px', color: '#64748b' }}>{u.email}</div>}
                </td>
                <td className="mono">{u.username}</td>
                <td>{role ? role.name : (u.role_name || '—')}</td>
                <td>
                  <span style={{ color: u.active !== false ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
                    {u.active !== false ? 'Active' : 'Disabled'}
                  </span>
                </td>
                <td>
                  <div className="row-actions">
                    <button type="button" className="btn-secondary" onClick={() => handleOpenEditUser(u)}>
                      Edit
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => handleOpenResetPw(u)}>
                      Reset PW
                    </button>
                    <button type="button" className="btn-secondary" onClick={() => handleToggleUserActive(u)}>
                      {u.active !== false ? 'Disable' : 'Enable'}
                    </button>
                    <button type="button" className="btn-danger-text" onClick={() => handleDeleteUser(u)}>
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
          {users.length === 0 && (
            <tr>
              <td colSpan="5" className="table-empty">
                No staff users added yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

function RoleModal({ initialRole = null, onSave, onClose }) {
  const [name, setName] = useState(initialRole?.name || '');
  const [permissions, setPermissions] = useState(
    initialRole ? initialRole.permissions : ALL_PERMISSION_KEYS.slice()
  );

  const togglePermission = (key) => {
    setPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSelectAll = (select) => {
    setPermissions(select ? ALL_PERMISSION_KEYS.slice() : []);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSave(name.trim(), permissions);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Role Name *
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>

      <div style={{ margin: '14px 0 8px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontWeight: 600, fontSize: '13px' }}>Allowed Dashboard Views:</span>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '2px 8px' }} onClick={() => handleSelectAll(true)}>
            Select All
          </button>
          <button type="button" className="btn-secondary" style={{ fontSize: '11px', padding: '2px 8px' }} onClick={() => handleSelectAll(false)}>
            Clear All
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', padding: '8px 0' }}>
        {PERMISSION_VIEWS.map((pv) => (
          <label key={pv.key} style={{ display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
            <input
              type="checkbox"
              checked={permissions.includes(pv.key)}
              onChange={() => togglePermission(pv.key)}
              style={{ width: 'auto' }}
            />
            <span style={{ fontSize: '12.5px' }}>{pv.label}</span>
          </label>
        ))}
      </div>

      <div className="row-actions" style={{ marginTop: '16px' }}>
        <button type="submit" className="btn-primary">
          Save Role
        </button>
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function UserModal({ initialUser = null, roles = [], onSave, onClose }) {
  const [name, setName] = useState(initialUser?.name || '');
  const [username, setUsername] = useState(initialUser?.username || '');
  const [email, setEmail] = useState(initialUser?.email || '');
  const [phone, setPhone] = useState(initialUser?.phone || '');
  const [password, setPassword] = useState(initialUser?.password || '');
  const [roleId, setRoleId] = useState(initialUser?.role_id || (roles[0]?.id || ''));
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    if (!name.trim() || !username.trim()) {
      setError('Please provide a name and username.');
      return;
    }
    if (!initialUser && !password) {
      setError('Please enter an initial password.');
      return;
    }

    onSave({
      name: name.trim(),
      username: username.trim().toLowerCase(),
      email: email.trim(),
      phone: phone.trim(),
      password,
      role_id: Number(roleId),
    });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Staff Name *
        <input value={name} onChange={(e) => setName(e.target.value)} required />
      </label>
      <label>
        Username (Login ID) *
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. sita.sharma"
          required
        />
      </label>
      <label>
        Email Address
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="e.g. sita@rtccourier.com"
        />
      </label>
      <label>
        Phone Number
        <input
          type="text"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          placeholder="e.g. 9841000000"
        />
      </label>
      {!initialUser && (
        <label>
          Initial Password *
          <input
            type="text"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
      )}
      <label>
        Role *
        <select value={roleId} onChange={(e) => setRoleId(e.target.value)} required>
          {roles.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name}
            </option>
          ))}
        </select>
      </label>
      {error && <p className="form-error">{error}</p>}
      <div className="row-actions" style={{ marginTop: '14px' }}>
        <button type="submit" className="btn-primary">
          Save User
        </button>
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}

function ResetStaffPwModal({ user, onReset, onClose }) {
  const [password, setPassword] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    onReset(user.id, { password });
    onClose();
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        New Password *
        <input
          type="text"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
      </label>
      <div className="row-actions" style={{ marginTop: '12px' }}>
        <button type="submit" className="btn-primary">
          Set Password
        </button>
        <button type="button" className="btn-secondary" onClick={onClose}>
          Cancel
        </button>
      </div>
    </form>
  );
}
