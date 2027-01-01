import { PERMISSION_LABELS, PERMISSIONS, ROLE_LABELS, ROLE_PERMISSIONS, ROLES } from '@/core/auth/permissions';

/** Role x permission table rendered from the same data the guards use. */
export function PermissionMatrix() {
  return (
    <table className="table matrix">
      <thead>
        <tr>
          <th>Permission</th>
          {ROLES.map((role) => (
            <th key={role} className="matrix__role">
              {ROLE_LABELS[role]}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {PERMISSIONS.map((permission) => (
          <tr key={permission}>
            <td>
              <code>{permission}</code>
              <div className="matrix__label">{PERMISSION_LABELS[permission]}</div>
            </td>
            {ROLES.map((role) => {
              const granted = ROLE_PERMISSIONS[role].includes(permission);
              return (
                <td key={role} className={`matrix__cell ${granted ? 'is-granted' : ''}`}>
                  {granted ? '✔' : '—'}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
