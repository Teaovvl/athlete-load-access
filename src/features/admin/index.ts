/**
 * Public API of the admin feature (users, roles, audit log).
 * Its pages are lazy chunks: only the reducer is part of the main bundle.
 */
export { PermissionMatrix } from './components/PermissionMatrix';
export { AuditLogContainer } from './containers/AuditLogContainer';
export { UserDetailContainer } from './containers/UserDetailContainer';
export { UsersListContainer } from './containers/UsersListContainer';
export { default as adminReducer } from './model/adminSlice';
