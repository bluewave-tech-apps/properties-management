import 'dotenv/config'
import { PrismaPg } from '@prisma/adapter-pg'
import { Pool } from 'pg'
import { PrismaClient } from '../src/generated/prisma/client'
import type { PermissionAccessKind, RoleScopeType } from '../src/generated/prisma/client'

export interface SeedPermissionDef {
  moduleCode: string
  resource: string
  action: string
  code: string
  nameEn: string
  nameAr: string
  accessKind: PermissionAccessKind
}

export const PERMISSION_MODULES = [
  { code: 'organization', nameEn: 'Organization Management', nameAr: 'إدارة الهيكل التنظيمي', sortOrder: 1 },
  { code: 'employees', nameEn: 'Employees Management', nameAr: 'إدارة الموظفين', sortOrder: 2 },
  { code: 'identity', nameEn: 'User Accounts & Identity', nameAr: 'حسابات المستخدمين والهوية', sortOrder: 3 },
  { code: 'rbac', nameEn: 'Roles & Permissions', nameAr: 'الأدوار والصلاحيات', sortOrder: 4 },
  { code: 'data_scopes', nameEn: 'Data Scopes', nameAr: 'نطاقات البيانات', sortOrder: 5 },
  { code: 'staff_assignments', nameEn: 'Staff Assignments', nameAr: 'تعيينات الموظفين', sortOrder: 6 },
  { code: 'approvals', nameEn: 'Workflow & Approvals', nameAr: 'الموافقات وسير العمل', sortOrder: 7 },
  { code: 'audit', nameEn: 'Audit Logging', nameAr: 'سجل التدقيق', sortOrder: 8 },
  { code: 'properties', nameEn: 'Properties', nameAr: 'العقارات', sortOrder: 9 },
  { code: 'customers', nameEn: 'Customers', nameAr: 'العملاء', sortOrder: 10 },
] as const

export const PERMISSIONS_CATALOG: readonly SeedPermissionDef[] = [
  // Organization
  { moduleCode: 'organization', resource: 'dashboard', action: 'view', code: 'organization.dashboard.view', nameEn: 'View Organization Dashboard', nameAr: 'عرض لوحة الهيكل التنظيمي', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'lookup', action: 'view', code: 'organization.lookup.view', nameEn: 'View Reference Lookups', nameAr: 'عرض البيانات المرجعية', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'orgchart', action: 'view', code: 'organization.orgchart.view', nameEn: 'View Organizational Chart', nameAr: 'عرض الهيكل التنظيمي المرئي', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'company', action: 'view', code: 'organization.company.view', nameEn: 'View Companies', nameAr: 'عرض الشركات', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'company', action: 'create', code: 'organization.company.create', nameEn: 'Create Company', nameAr: 'إنشاء شركة', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'company', action: 'update', code: 'organization.company.update', nameEn: 'Update Company', nameAr: 'تعديل شركة', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'company', action: 'deactivate', code: 'organization.company.deactivate', nameEn: 'Suspend/Deactivate Company', nameAr: 'إيقاف أو تعطيل شركة', accessKind: 'DELETE' },
  { moduleCode: 'organization', resource: 'company', action: 'settings', code: 'organization.company.settings', nameEn: 'Manage Company Settings', nameAr: 'إدارة إعدادات الشركة', accessKind: 'ADMIN' },
  { moduleCode: 'organization', resource: 'branch', action: 'view', code: 'organization.branch.view', nameEn: 'View Branches', nameAr: 'عرض الفروع', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'branch', action: 'create', code: 'organization.branch.create', nameEn: 'Create Branch', nameAr: 'إنشاء فرع', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'branch', action: 'update', code: 'organization.branch.update', nameEn: 'Update Branch', nameAr: 'تعديل فرع', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'branch', action: 'deactivate', code: 'organization.branch.deactivate', nameEn: 'Deactivate/Close Branch', nameAr: 'تعطيل أو إغلاق فرع', accessKind: 'DELETE' },
  { moduleCode: 'organization', resource: 'department', action: 'view', code: 'organization.department.view', nameEn: 'View Departments', nameAr: 'عرض الأقسام', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'department', action: 'create', code: 'organization.department.create', nameEn: 'Create Department', nameAr: 'إنشاء قسم', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'department', action: 'update', code: 'organization.department.update', nameEn: 'Update Department', nameAr: 'تعديل قسم', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'department', action: 'deactivate', code: 'organization.department.deactivate', nameEn: 'Deactivate Department', nameAr: 'تعطيل قسم', accessKind: 'DELETE' },
  { moduleCode: 'organization', resource: 'department', action: 'assign_manager', code: 'organization.department.assign_manager', nameEn: 'Assign Department Manager', nameAr: 'تعيين مدير قسم', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'team', action: 'view', code: 'organization.team.view', nameEn: 'View Teams', nameAr: 'عرض الفرق', accessKind: 'READ' },
  { moduleCode: 'organization', resource: 'team', action: 'create', code: 'organization.team.create', nameEn: 'Create Team', nameAr: 'إنشاء فريق', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'team', action: 'update', code: 'organization.team.update', nameEn: 'Update Team', nameAr: 'تعديل فريق', accessKind: 'WRITE' },
  { moduleCode: 'organization', resource: 'team', action: 'deactivate', code: 'organization.team.deactivate', nameEn: 'Deactivate Team', nameAr: 'تعطيل فريق', accessKind: 'DELETE' },
  { moduleCode: 'organization', resource: 'team', action: 'assign_members', code: 'organization.team.assign_members', nameEn: 'Assign Team Members', nameAr: 'تعيين أعضاء الفريق', accessKind: 'WRITE' },

  // Employees
  { moduleCode: 'employees', resource: 'employee', action: 'view', code: 'employees.employee.view', nameEn: 'View Employees', nameAr: 'عرض الموظفين', accessKind: 'READ' },
  { moduleCode: 'employees', resource: 'employee', action: 'create', code: 'employees.employee.create', nameEn: 'Create Employee', nameAr: 'إضافة موظف', accessKind: 'WRITE' },
  { moduleCode: 'employees', resource: 'employee', action: 'update', code: 'employees.employee.update', nameEn: 'Update Employee', nameAr: 'تعديل موظف', accessKind: 'WRITE' },
  { moduleCode: 'employees', resource: 'employee', action: 'deactivate', code: 'employees.employee.deactivate', nameEn: 'Suspend/Deactivate Employee', nameAr: 'إيقاف موظف', accessKind: 'DELETE' },
  { moduleCode: 'employees', resource: 'employee', action: 'transfer', code: 'employees.employee.transfer', nameEn: 'Transfer/Promote Employee', nameAr: 'نقل أو ترقية موظف', accessKind: 'WRITE' },
  { moduleCode: 'employees', resource: 'employee', action: 'terminate', code: 'employees.employee.terminate', nameEn: 'Terminate Employee', nameAr: 'إنهاء خدمة موظف', accessKind: 'DELETE' },
  { moduleCode: 'employees', resource: 'employee', action: 'export', code: 'employees.employee.export', nameEn: 'Export Employees', nameAr: 'تصدير بيانات الموظفين', accessKind: 'EXPORT' },
  { moduleCode: 'employees', resource: 'history', action: 'view', code: 'employees.history.view', nameEn: 'View Employment History', nameAr: 'عرض السجل الوظيفي', accessKind: 'READ' },

  // Identity
  { moduleCode: 'identity', resource: 'user', action: 'view', code: 'identity.user.view', nameEn: 'View User Accounts', nameAr: 'عرض حسابات المستخدمين', accessKind: 'READ' },
  { moduleCode: 'identity', resource: 'user', action: 'invite', code: 'identity.user.invite', nameEn: 'Invite User', nameAr: 'دعوة مستخدم', accessKind: 'WRITE' },
  { moduleCode: 'identity', resource: 'user', action: 'activate', code: 'identity.user.activate', nameEn: 'Activate User Account', nameAr: 'تفعيل حساب مستخدم', accessKind: 'WRITE' },
  { moduleCode: 'identity', resource: 'user', action: 'suspend', code: 'identity.user.suspend', nameEn: 'Suspend User Account', nameAr: 'إيقاف حساب مستخدم', accessKind: 'DELETE' },
  { moduleCode: 'identity', resource: 'user', action: 'lock', code: 'identity.user.lock', nameEn: 'Lock/Unlock User Account', nameAr: 'قفل/فتح حساب مستخدم', accessKind: 'ADMIN' },
  { moduleCode: 'identity', resource: 'user', action: 'link_employee', code: 'identity.user.link_employee', nameEn: 'Link User to Employee', nameAr: 'ربط المستخدم بموظف', accessKind: 'WRITE' },
  { moduleCode: 'identity', resource: 'user', action: 'revoke_invitation', code: 'identity.user.revoke_invitation', nameEn: 'Revoke User Invitation', nameAr: 'إلغاء دعوة مستخدم', accessKind: 'DELETE' },
  { moduleCode: 'identity', resource: 'access_history', action: 'view', code: 'identity.access_history.view', nameEn: 'View Access History', nameAr: 'عرض سجل الدخول', accessKind: 'READ' },

  // RBAC
  { moduleCode: 'rbac', resource: 'role', action: 'view', code: 'rbac.role.view', nameEn: 'View Roles', nameAr: 'عرض الأدوار', accessKind: 'READ' },
  { moduleCode: 'rbac', resource: 'role', action: 'create', code: 'rbac.role.create', nameEn: 'Create Role', nameAr: 'إنشاء دور', accessKind: 'WRITE' },
  { moduleCode: 'rbac', resource: 'role', action: 'update', code: 'rbac.role.update', nameEn: 'Update Role', nameAr: 'تعديل دور', accessKind: 'WRITE' },
  { moduleCode: 'rbac', resource: 'role', action: 'delete', code: 'rbac.role.delete', nameEn: 'Delete Role', nameAr: 'حذف دور', accessKind: 'DELETE' },
  { moduleCode: 'rbac', resource: 'role', action: 'assign', code: 'rbac.role.assign', nameEn: 'Assign Roles to Users', nameAr: 'تعيين الأدوار للمستخدمين', accessKind: 'ADMIN' },
  { moduleCode: 'rbac', resource: 'role', action: 'compare', code: 'rbac.role.compare', nameEn: 'Compare Roles', nameAr: 'مقارنة الأدوار', accessKind: 'READ' },
  { moduleCode: 'rbac', resource: 'permission', action: 'view', code: 'rbac.permission.view', nameEn: 'View Permission Catalog', nameAr: 'عرض دليل الصلاحيات', accessKind: 'READ' },
  { moduleCode: 'rbac', resource: 'permission', action: 'manage', code: 'rbac.permission.manage', nameEn: 'Manage Role Permissions', nameAr: 'إدارة صلاحيات الأدوار', accessKind: 'ADMIN' },
  { moduleCode: 'rbac', resource: 'override', action: 'view', code: 'rbac.override.view', nameEn: 'View Permission Overrides', nameAr: 'عرض استثناءات الصلاحيات', accessKind: 'READ' },
  { moduleCode: 'rbac', resource: 'override', action: 'manage', code: 'rbac.override.manage', nameEn: 'Manage Permission Overrides', nameAr: 'إدارة استثناءات الصلاحيات', accessKind: 'ADMIN' },
  { moduleCode: 'rbac', resource: 'effective_permissions', action: 'view', code: 'rbac.effective_permissions.view', nameEn: 'View Effective Permissions', nameAr: 'عرض الصلاحيات الفعلية', accessKind: 'READ' },

  // Data Scopes
  { moduleCode: 'data_scopes', resource: 'scope', action: 'view', code: 'data_scopes.scope.view', nameEn: 'View Data Scopes', nameAr: 'عرض نطاقات البيانات', accessKind: 'READ' },
  { moduleCode: 'data_scopes', resource: 'scope', action: 'create', code: 'data_scopes.scope.create', nameEn: 'Create Data Scope', nameAr: 'إنشاء نطاق بيانات', accessKind: 'WRITE' },
  { moduleCode: 'data_scopes', resource: 'scope', action: 'update', code: 'data_scopes.scope.update', nameEn: 'Update Data Scope', nameAr: 'تعديل نطاق بيانات', accessKind: 'WRITE' },
  { moduleCode: 'data_scopes', resource: 'scope', action: 'delete', code: 'data_scopes.scope.delete', nameEn: 'Delete Data Scope', nameAr: 'حذف نطاق بيانات', accessKind: 'DELETE' },
  { moduleCode: 'data_scopes', resource: 'scope', action: 'assign', code: 'data_scopes.scope.assign', nameEn: 'Assign Data Scopes', nameAr: 'تعيين نطاقات البيانات', accessKind: 'ADMIN' },
  { moduleCode: 'data_scopes', resource: 'scope', action: 'simulate', code: 'data_scopes.scope.simulate', nameEn: 'Simulate Effective Scopes', nameAr: 'محاكاة النطاقات الفعلية', accessKind: 'READ' },

  // Staff Assignments
  { moduleCode: 'staff_assignments', resource: 'assignment', action: 'view', code: 'staff_assignments.assignment.view', nameEn: 'View Staff Assignments', nameAr: 'عرض تعيينات الموظفين', accessKind: 'READ' },
  { moduleCode: 'staff_assignments', resource: 'assignment', action: 'create', code: 'staff_assignments.assignment.create', nameEn: 'Create Staff Assignment', nameAr: 'إنشاء تعيين موظف', accessKind: 'WRITE' },
  { moduleCode: 'staff_assignments', resource: 'assignment', action: 'update', code: 'staff_assignments.assignment.update', nameEn: 'Update Staff Assignment', nameAr: 'تعديل تعيين موظف', accessKind: 'WRITE' },
  { moduleCode: 'staff_assignments', resource: 'assignment', action: 'delete', code: 'staff_assignments.assignment.delete', nameEn: 'End/Delete Staff Assignment', nameAr: 'إنهاء أو حذف تعيين', accessKind: 'DELETE' },
  { moduleCode: 'staff_assignments', resource: 'assignment', action: 'bulk_assign', code: 'staff_assignments.assignment.bulk_assign', nameEn: 'Bulk Assign Staff', nameAr: 'تعيين جماعي للموظفين', accessKind: 'WRITE' },
  { moduleCode: 'staff_assignments', resource: 'portfolio', action: 'view', code: 'staff_assignments.portfolio.view', nameEn: 'View Property Portfolios', nameAr: 'عرض المحافظ العقارية', accessKind: 'READ' },
  { moduleCode: 'staff_assignments', resource: 'portfolio', action: 'create', code: 'staff_assignments.portfolio.create', nameEn: 'Create Property Portfolio', nameAr: 'إنشاء محفظة عقارية', accessKind: 'WRITE' },
  { moduleCode: 'staff_assignments', resource: 'portfolio', action: 'update', code: 'staff_assignments.portfolio.update', nameEn: 'Update Property Portfolio', nameAr: 'تعديل محفظة عقارية', accessKind: 'WRITE' },
  { moduleCode: 'staff_assignments', resource: 'portfolio', action: 'archive', code: 'staff_assignments.portfolio.archive', nameEn: 'Archive Property Portfolio', nameAr: 'أرشفة محفظة عقارية', accessKind: 'DELETE' },
  { moduleCode: 'staff_assignments', resource: 'workload', action: 'view', code: 'staff_assignments.workload.view', nameEn: 'View Employee Workload', nameAr: 'عرض عبء عمل الموظفين', accessKind: 'READ' },

  // Approvals
  { moduleCode: 'approvals', resource: 'request', action: 'view', code: 'approvals.request.view', nameEn: 'View Approval Requests', nameAr: 'عرض طلبات الموافقة', accessKind: 'READ' },
  { moduleCode: 'approvals', resource: 'request', action: 'approve', code: 'approvals.request.approve', nameEn: 'Approve Requests', nameAr: 'اعتماد الطلبات', accessKind: 'ADMIN' },
  { moduleCode: 'approvals', resource: 'request', action: 'reject', code: 'approvals.request.reject', nameEn: 'Reject Requests', nameAr: 'رفض الطلبات', accessKind: 'ADMIN' },

  // Audit
  { moduleCode: 'audit', resource: 'log', action: 'view', code: 'audit.log.view', nameEn: 'View Audit Logs', nameAr: 'عرض سجلات التدقيق', accessKind: 'READ' },
  { moduleCode: 'audit', resource: 'log', action: 'export', code: 'audit.log.export', nameEn: 'Export Audit Logs', nameAr: 'تصدير سجلات التدقيق', accessKind: 'EXPORT' },

  // Existing platform bridge permissions + full Property Management catalog (53 total)
  { moduleCode: 'properties', resource: 'property', action: 'view', code: 'properties.property.view', nameEn: 'View Properties', nameAr: 'عرض العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'property', action: 'create', code: 'properties.property.create', nameEn: 'Create Property', nameAr: 'إضافة عقار', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'property', action: 'update', code: 'properties.property.update', nameEn: 'Update Property', nameAr: 'تعديل عقار', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'property', action: 'delete', code: 'properties.property.delete', nameEn: 'Delete Property', nameAr: 'حذف عقار', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'property', action: 'publish', code: 'properties.property.publish', nameEn: 'Publish Property', nameAr: 'نشر عقار', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'property', action: 'archive', code: 'properties.property.archive', nameEn: 'Archive Property', nameAr: 'أرشفة عقار', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'property', action: 'approve', code: 'properties.property.approve', nameEn: 'Approve Property', nameAr: 'اعتماد عقار', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'property', action: 'reject', code: 'properties.property.reject', nameEn: 'Reject Property', nameAr: 'رفض عقار', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'type', action: 'view', code: 'properties.type.view', nameEn: 'View Property Types', nameAr: 'عرض أنواع العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'type', action: 'manage', code: 'properties.type.manage', nameEn: 'Manage Property Types', nameAr: 'إدارة أنواع العقارات', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'building', action: 'view', code: 'properties.building.view', nameEn: 'View Buildings', nameAr: 'عرض المباني', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'building', action: 'create', code: 'properties.building.create', nameEn: 'Create Building', nameAr: 'إضافة مبنى', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'building', action: 'update', code: 'properties.building.update', nameEn: 'Update Building', nameAr: 'تعديل مبنى', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'building', action: 'archive', code: 'properties.building.archive', nameEn: 'Archive Building', nameAr: 'أرشفة مبنى', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'floor', action: 'view', code: 'properties.floor.view', nameEn: 'View Floors', nameAr: 'عرض الطوابق', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'floor', action: 'manage', code: 'properties.floor.manage', nameEn: 'Manage Floors', nameAr: 'إدارة الطوابق', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'unit', action: 'view', code: 'properties.unit.view', nameEn: 'View Units', nameAr: 'عرض الوحدات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'unit', action: 'create', code: 'properties.unit.create', nameEn: 'Create Unit', nameAr: 'إضافة وحدة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'unit', action: 'update', code: 'properties.unit.update', nameEn: 'Update Unit', nameAr: 'تعديل وحدة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'unit', action: 'archive', code: 'properties.unit.archive', nameEn: 'Archive Unit', nameAr: 'أرشفة وحدة', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'unit', action: 'split', code: 'properties.unit.split', nameEn: 'Split Unit', nameAr: 'تقسيم وحدة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'unit', action: 'merge', code: 'properties.unit.merge', nameEn: 'Merge Units', nameAr: 'دمج وحدات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'unit', action: 'change_status', code: 'properties.unit.change_status', nameEn: 'Change Unit Status', nameAr: 'تغيير حالة الوحدة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'owner', action: 'view', code: 'properties.owner.view', nameEn: 'View Property Owners', nameAr: 'عرض ملاك العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'owner', action: 'manage', code: 'properties.owner.manage', nameEn: 'Manage Property Owners', nameAr: 'إدارة ملاك العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'classification', action: 'view', code: 'properties.classification.view', nameEn: 'View Classifications', nameAr: 'عرض التصنيفات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'classification', action: 'manage', code: 'properties.classification.manage', nameEn: 'Manage Classifications', nameAr: 'إدارة التصنيفات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'feature', action: 'view', code: 'properties.feature.view', nameEn: 'View Property Features', nameAr: 'عرض خصائص العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'feature', action: 'manage', code: 'properties.feature.manage', nameEn: 'Manage Property Features', nameAr: 'إدارة خصائص العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'amenity', action: 'view', code: 'properties.amenity.view', nameEn: 'View Amenities', nameAr: 'عرض المرافق', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'amenity', action: 'manage', code: 'properties.amenity.manage', nameEn: 'Manage Amenities', nameAr: 'إدارة المرافق', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'document', action: 'view', code: 'properties.document.view', nameEn: 'View Property Documents', nameAr: 'عرض مستندات العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'document', action: 'upload', code: 'properties.document.upload', nameEn: 'Upload Property Documents', nameAr: 'رفع مستندات العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'document', action: 'update', code: 'properties.document.update', nameEn: 'Update Property Documents', nameAr: 'تعديل مستندات العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'document', action: 'verify', code: 'properties.document.verify', nameEn: 'Verify Property Documents', nameAr: 'التحقق من المستندات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'document', action: 'approve', code: 'properties.document.approve', nameEn: 'Approve Property Documents', nameAr: 'اعتماد المستندات', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'document', action: 'delete', code: 'properties.document.delete', nameEn: 'Delete Property Documents', nameAr: 'حذف المستندات', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'media', action: 'view', code: 'properties.media.view', nameEn: 'View Property Media', nameAr: 'عرض وسائط العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'media', action: 'upload', code: 'properties.media.upload', nameEn: 'Upload Property Media', nameAr: 'رفع وسائط العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'media', action: 'manage', code: 'properties.media.manage', nameEn: 'Manage Property Media', nameAr: 'إدارة وسائط العقارات', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'media', action: 'approve', code: 'properties.media.approve', nameEn: 'Approve Property Media', nameAr: 'اعتماد الوسائط', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'media', action: 'publish', code: 'properties.media.publish', nameEn: 'Publish Property Media', nameAr: 'نشر الوسائط', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'valuation', action: 'view', code: 'properties.valuation.view', nameEn: 'View Valuations', nameAr: 'عرض التقييمات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'valuation', action: 'create', code: 'properties.valuation.create', nameEn: 'Create Valuation', nameAr: 'إنشاء تقييم', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'valuation', action: 'update', code: 'properties.valuation.update', nameEn: 'Update Valuation', nameAr: 'تعديل تقييم', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'valuation', action: 'approve', code: 'properties.valuation.approve', nameEn: 'Approve Valuation', nameAr: 'اعتماد تقييم', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'agreement', action: 'view', code: 'properties.agreement.view', nameEn: 'View Management Agreements', nameAr: 'عرض عقود الإدارة', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'agreement', action: 'create', code: 'properties.agreement.create', nameEn: 'Create Management Agreement', nameAr: 'إنشاء عقد إدارة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'agreement', action: 'update', code: 'properties.agreement.update', nameEn: 'Update Management Agreement', nameAr: 'تعديل عقد إدارة', accessKind: 'WRITE' },
  { moduleCode: 'properties', resource: 'agreement', action: 'approve', code: 'properties.agreement.approve', nameEn: 'Approve Management Agreement', nameAr: 'اعتماد عقد إدارة', accessKind: 'ADMIN' },
  { moduleCode: 'properties', resource: 'agreement', action: 'terminate', code: 'properties.agreement.terminate', nameEn: 'Terminate Management Agreement', nameAr: 'إنهاء عقد إدارة', accessKind: 'DELETE' },
  { moduleCode: 'properties', resource: 'report', action: 'view', code: 'properties.report.view', nameEn: 'View Property Reports', nameAr: 'عرض تقارير العقارات', accessKind: 'READ' },
  { moduleCode: 'properties', resource: 'report', action: 'export', code: 'properties.report.export', nameEn: 'Export Property Reports', nameAr: 'تصدير تقارير العقارات', accessKind: 'EXPORT' },
  { moduleCode: 'customers', resource: 'customer', action: 'view', code: 'customers.customer.view', nameEn: 'View Customers', nameAr: 'عرض العملاء', accessKind: 'READ' },
  { moduleCode: 'customers', resource: 'customer', action: 'create', code: 'customers.customer.create', nameEn: 'Create Customer', nameAr: 'إضافة عميل', accessKind: 'WRITE' },
  { moduleCode: 'customers', resource: 'customer', action: 'update', code: 'customers.customer.update', nameEn: 'Update Customer', nameAr: 'تعديل عميل', accessKind: 'WRITE' },
  { moduleCode: 'customers', resource: 'customer', action: 'delete', code: 'customers.customer.delete', nameEn: 'Delete Customer', nameAr: 'حذف عميل', accessKind: 'DELETE' },
]

const ALL_CODES = PERMISSIONS_CATALOG.map((p) => p.code)
const READ_CODES = PERMISSIONS_CATALOG.filter((p) => p.accessKind === 'READ').map((p) => p.code)
const COMPANY_ADMIN_CODES = ALL_CODES.filter((c) => c !== 'organization.company.create' && c !== 'organization.company.deactivate')

export interface RoleTemplateDef {
  scopeType: RoleScopeType
  code: string
  nameEn: string
  nameAr: string
  description: string
  hierarchyRank: number
  permissions: readonly string[]
}

export const PLATFORM_ROLE_TEMPLATES: readonly RoleTemplateDef[] = [
  {
    scopeType: 'PLATFORM',
    code: 'platform_super_admin',
    nameEn: 'Super Admin',
    nameAr: 'مدير النظام الأعلى',
    description: 'Full unrestricted access across the entire platform and all companies.',
    hierarchyRank: 0,
    permissions: ALL_CODES,
  },
  {
    scopeType: 'PLATFORM',
    code: 'platform_administrator',
    nameEn: 'Platform Administrator',
    nameAr: 'مدير المنصة',
    description: 'Manages companies, platform roles, users, and global configuration.',
    hierarchyRank: 5,
    permissions: ALL_CODES.filter((c) => c !== 'audit.log.export'),
  },
  {
    scopeType: 'PLATFORM',
    code: 'platform_support',
    nameEn: 'Platform Support',
    nameAr: 'دعم المنصة',
    description: 'Read-oriented support role with user invitation assistance.',
    hierarchyRank: 10,
    permissions: [...READ_CODES, 'identity.user.invite'],
  },
  {
    scopeType: 'PLATFORM',
    code: 'platform_auditor',
    nameEn: 'Platform Auditor',
    nameAr: 'مدقق المنصة',
    description: 'Read-only access to organization, RBAC, scopes, and audit logs.',
    hierarchyRank: 15,
    permissions: [...READ_CODES, 'audit.log.export'],
  },
]

export const COMPANY_ROLE_TEMPLATES: readonly Omit<RoleTemplateDef, 'scopeType'>[] = [
  { code: 'company_owner', nameEn: 'Company Owner', nameAr: 'مالك الشركة', description: 'Full control over the company.', hierarchyRank: 20, permissions: COMPANY_ADMIN_CODES },
  { code: 'company_administrator', nameEn: 'Company Administrator', nameAr: 'مدير الشركة', description: 'Administers organization, staff, roles, and scopes.', hierarchyRank: 25, permissions: COMPANY_ADMIN_CODES },
  { code: 'general_manager', nameEn: 'General Manager', nameAr: 'المدير العام', description: 'Oversees all company operations and approvals.', hierarchyRank: 30, permissions: COMPANY_ADMIN_CODES.filter((c) => !c.startsWith('rbac.permission.manage')) },
  { code: 'hr_manager', nameEn: 'HR Manager', nameAr: 'مدير الموارد البشرية', description: 'Manages employees, transfers, departments, teams, and HR approvals.', hierarchyRank: 40, permissions: ['organization.dashboard.view', 'organization.lookup.view', 'organization.orgchart.view', 'organization.branch.view', 'organization.department.view', 'organization.department.create', 'organization.department.update', 'organization.department.assign_manager', 'organization.team.view', 'organization.team.create', 'organization.team.update', 'organization.team.assign_members', 'employees.employee.view', 'employees.employee.create', 'employees.employee.update', 'employees.employee.deactivate', 'employees.employee.transfer', 'employees.employee.terminate', 'employees.employee.export', 'employees.history.view', 'identity.user.view', 'identity.user.invite', 'identity.user.link_employee', 'approvals.request.view', 'approvals.request.approve', 'approvals.request.reject'] },
  { code: 'hr_staff', nameEn: 'HR Staff', nameAr: 'موظف موارد بشرية', description: 'Handles day-to-day employee records and team updates.', hierarchyRank: 50, permissions: ['organization.dashboard.view', 'organization.lookup.view', 'organization.branch.view', 'organization.department.view', 'organization.team.view', 'employees.employee.view', 'employees.employee.create', 'employees.employee.update', 'employees.history.view'] },
  { code: 'branch_manager', nameEn: 'Branch Manager', nameAr: 'مدير فرع', description: 'Manages assigned branch operations and staff.', hierarchyRank: 45, permissions: ['organization.dashboard.view', 'organization.branch.view', 'organization.department.view', 'organization.team.view', 'organization.orgchart.view', 'employees.employee.view', 'employees.employee.transfer', 'employees.history.view', 'staff_assignments.assignment.view', 'staff_assignments.assignment.create', 'staff_assignments.workload.view', 'properties.property.view', 'customers.customer.view'] },
  { code: 'department_manager', nameEn: 'Department Manager', nameAr: 'مدير قسم', description: 'Manages department employees, teams, and assignments.', hierarchyRank: 45, permissions: ['organization.dashboard.view', 'organization.department.view', 'organization.team.view', 'organization.team.assign_members', 'employees.employee.view', 'employees.history.view', 'staff_assignments.assignment.view', 'staff_assignments.workload.view'] },
  { code: 'sales_manager', nameEn: 'Sales Manager', nameAr: 'مدير مبيعات', description: 'Leads sales teams and property assignments.', hierarchyRank: 50, permissions: ['organization.dashboard.view', 'organization.team.view', 'organization.team.assign_members', 'employees.employee.view', 'staff_assignments.assignment.view', 'staff_assignments.assignment.create', 'staff_assignments.portfolio.view', 'staff_assignments.workload.view', 'properties.property.view', 'properties.property.update', 'customers.customer.view', 'customers.customer.create', 'customers.customer.update'] },
  { code: 'sales_agent', nameEn: 'Sales Agent', nameAr: 'وكيل مبيعات', description: 'Works with assigned properties and customers.', hierarchyRank: 70, permissions: ['properties.property.view', 'customers.customer.view', 'customers.customer.create', 'customers.customer.update', 'staff_assignments.assignment.view'] },
  {
    code: 'property_administrator',
    nameEn: 'Property Administrator',
    nameAr: 'مدير إدارة العقارات',
    description: 'Broad Property Management access including configuration catalogs.',
    hierarchyRank: 28,
    permissions: [
      ...ALL_CODES.filter((c) => c.startsWith('properties.')),
      'organization.lookup.view',
      'organization.branch.view',
      'approvals.request.view',
      'approvals.request.approve',
      'approvals.request.reject',
      'audit.log.view',
      'staff_assignments.portfolio.view',
      'staff_assignments.portfolio.create',
      'staff_assignments.portfolio.update',
    ],
  },
  {
    code: 'property_manager',
    nameEn: 'Property Manager',
    nameAr: 'مدير عقارات',
    description: 'Manages properties, buildings, floors, units, classifications, amenities, documents, media, agreements, and reports.',
    hierarchyRank: 50,
    permissions: [
      'organization.lookup.view',
      'organization.branch.view',
      'properties.property.view',
      'properties.property.create',
      'properties.property.update',
      'properties.property.archive',
      'properties.property.publish',
      'properties.type.view',
      'properties.building.view',
      'properties.building.create',
      'properties.building.update',
      'properties.building.archive',
      'properties.floor.view',
      'properties.floor.manage',
      'properties.unit.view',
      'properties.unit.create',
      'properties.unit.update',
      'properties.unit.archive',
      'properties.unit.change_status',
      'properties.owner.view',
      'properties.owner.manage',
      'properties.classification.view',
      'properties.classification.manage',
      'properties.feature.view',
      'properties.feature.manage',
      'properties.amenity.view',
      'properties.amenity.manage',
      'properties.document.view',
      'properties.document.upload',
      'properties.document.update',
      'properties.media.view',
      'properties.media.upload',
      'properties.media.manage',
      'properties.valuation.view',
      'properties.agreement.view',
      'properties.agreement.create',
      'properties.agreement.update',
      'properties.report.view',
      'staff_assignments.assignment.view',
      'staff_assignments.assignment.create',
      'staff_assignments.portfolio.view',
      'staff_assignments.portfolio.create',
      'staff_assignments.portfolio.update',
      'customers.customer.view',
    ],
  },
  {
    code: 'property_supervisor',
    nameEn: 'Property Supervisor',
    nameAr: 'مشرف عقارات',
    description: 'Reviews and approves properties, documents, media, unit transformations, valuations, and agreements.',
    hierarchyRank: 42,
    permissions: [
      'organization.lookup.view',
      'organization.branch.view',
      'properties.property.view',
      'properties.property.approve',
      'properties.property.reject',
      'properties.property.publish',
      'properties.type.view',
      'properties.building.view',
      'properties.floor.view',
      'properties.unit.view',
      'properties.unit.split',
      'properties.unit.merge',
      'properties.owner.view',
      'properties.classification.view',
      'properties.feature.view',
      'properties.amenity.view',
      'properties.document.view',
      'properties.document.verify',
      'properties.document.approve',
      'properties.media.view',
      'properties.media.approve',
      'properties.media.publish',
      'properties.valuation.view',
      'properties.valuation.approve',
      'properties.agreement.view',
      'properties.agreement.approve',
      'properties.report.view',
      'properties.report.export',
      'approvals.request.view',
      'approvals.request.approve',
      'approvals.request.reject',
    ],
  },
  {
    code: 'property_data_entry',
    nameEn: 'Property Data Entry Officer',
    nameAr: 'مدخل بيانات عقارية',
    description: 'Registers properties, buildings, floors, and units and uploads documents/media without approval rights.',
    hierarchyRank: 72,
    permissions: [
      'organization.lookup.view',
      'organization.branch.view',
      'properties.property.view',
      'properties.property.create',
      'properties.property.update',
      'properties.type.view',
      'properties.building.view',
      'properties.building.create',
      'properties.building.update',
      'properties.floor.view',
      'properties.floor.manage',
      'properties.unit.view',
      'properties.unit.create',
      'properties.unit.update',
      'properties.owner.view',
      'properties.classification.view',
      'properties.feature.view',
      'properties.amenity.view',
      'properties.document.view',
      'properties.document.upload',
      'properties.media.view',
      'properties.media.upload',
    ],
  },
  {
    code: 'property_valuation_officer',
    nameEn: 'Property Valuation Officer',
    nameAr: 'مسؤول تقييم عقاري',
    description: 'Views properties/units and prepares valuation drafts and reports without self-approval rights.',
    hierarchyRank: 60,
    permissions: [
      'organization.lookup.view',
      'properties.property.view',
      'properties.building.view',
      'properties.unit.view',
      'properties.valuation.view',
      'properties.valuation.create',
      'properties.valuation.update',
      'properties.document.view',
      'properties.document.upload',
      'properties.report.view',
    ],
  },
  {
    code: 'property_document_officer',
    nameEn: 'Property Document Officer',
    nameAr: 'مسؤول مستندات عقارية',
    description: 'Uploads, updates, verifies, and monitors expiry of property documents.',
    hierarchyRank: 60,
    permissions: [
      'organization.lookup.view',
      'properties.property.view',
      'properties.building.view',
      'properties.unit.view',
      'properties.agreement.view',
      'properties.document.view',
      'properties.document.upload',
      'properties.document.update',
      'properties.document.verify',
      'properties.report.view',
    ],
  },
  {
    code: 'property_read_only',
    nameEn: 'Property Read-Only User',
    nameAr: 'مستخدم قراءة للعقارات',
    description: 'Read-only access to authorized property records with zero mutation rights.',
    hierarchyRank: 88,
    permissions: ALL_CODES.filter((c) => c.startsWith('properties.') && c.endsWith('.view')),
  },
  { code: 'leasing_manager', nameEn: 'Leasing Manager', nameAr: 'مدير تأجير', description: 'Oversees rental listings, customers, and leasing staff.', hierarchyRank: 50, permissions: ['properties.property.view', 'properties.property.update', 'customers.customer.view', 'customers.customer.create', 'customers.customer.update', 'staff_assignments.assignment.view'] },
  { code: 'accountant', nameEn: 'Accountant', nameAr: 'محاسب', description: 'Read-only access to company, properties, and customers.', hierarchyRank: 55, permissions: ['organization.company.view', 'organization.branch.view', 'properties.property.view', 'customers.customer.view', 'audit.log.view'] },
  { code: 'marketing_manager', nameEn: 'Marketing Manager', nameAr: 'مدير تسويق', description: 'Manages published property listings and customer leads.', hierarchyRank: 55, permissions: ['properties.property.view', 'properties.property.update', 'properties.property.publish', 'customers.customer.view'] },
  { code: 'maintenance_manager', nameEn: 'Maintenance Manager', nameAr: 'مدير صيانة', description: 'Coordinates maintenance assignments and properties.', hierarchyRank: 55, permissions: ['properties.property.view', 'staff_assignments.assignment.view', 'staff_assignments.assignment.create', 'organization.team.view'] },
  { code: 'customer_service_agent', nameEn: 'Customer Service Agent', nameAr: 'موظف خدمة عملاء', description: 'Supports customer inquiries and views listings.', hierarchyRank: 70, permissions: ['properties.property.view', 'customers.customer.view', 'customers.customer.create'] },
  { code: 'read_only_auditor', nameEn: 'Read Only Auditor', nameAr: 'مدقق للقراءة فقط', description: 'Read-only company auditor role.', hierarchyRank: 90, permissions: READ_CODES.filter((c) => c !== 'organization.company.create') },
]

const COUNTRIES = [
  { iso2: 'SA', iso3: 'SAU', nameEn: 'Saudi Arabia', nameAr: 'المملكة العربية السعودية', phoneCode: '+966' },
  { iso2: 'AE', iso3: 'ARE', nameEn: 'United Arab Emirates', nameAr: 'الإمارات العربية المتحدة', phoneCode: '+971' },
  { iso2: 'EG', iso3: 'EGY', nameEn: 'Egypt', nameAr: 'مصر', phoneCode: '+20' },
  { iso2: 'QA', iso3: 'QAT', nameEn: 'Qatar', nameAr: 'قطر', phoneCode: '+974' },
  { iso2: 'KW', iso3: 'KWT', nameEn: 'Kuwait', nameAr: 'الكويت', phoneCode: '+965' },
  { iso2: 'BH', iso3: 'BHR', nameEn: 'Bahrain', nameAr: 'البحرين', phoneCode: '+973' },
  { iso2: 'OM', iso3: 'OMN', nameEn: 'Oman', nameAr: 'عُمان', phoneCode: '+968' },
  { iso2: 'JO', iso3: 'JOR', nameEn: 'Jordan', nameAr: 'الأردن', phoneCode: '+962' },
  { iso2: 'US', iso3: 'USA', nameEn: 'United States', nameAr: 'الولايات المتحدة', phoneCode: '+1' },
  { iso2: 'GB', iso3: 'GBR', nameEn: 'United Kingdom', nameAr: 'المملكة المتحدة', phoneCode: '+44' },
]

const CURRENCIES = [
  { code: 'SAR', nameEn: 'Saudi Riyal', nameAr: 'ريال سعودي', symbol: 'SAR', decimalPlaces: 2 },
  { code: 'AED', nameEn: 'UAE Dirham', nameAr: 'درهم إماراتي', symbol: 'AED', decimalPlaces: 2 },
  { code: 'EGP', nameEn: 'Egyptian Pound', nameAr: 'جنيه مصري', symbol: 'EGP', decimalPlaces: 2 },
  { code: 'QAR', nameEn: 'Qatari Riyal', nameAr: 'ريال قطري', symbol: 'QAR', decimalPlaces: 2 },
  { code: 'KWD', nameEn: 'Kuwaiti Dinar', nameAr: 'دينار كويتي', symbol: 'KWD', decimalPlaces: 3 },
  { code: 'USD', nameEn: 'US Dollar', nameAr: 'دولار أمريكي', symbol: '$', decimalPlaces: 2 },
  { code: 'EUR', nameEn: 'Euro', nameAr: 'يورو', symbol: '€', decimalPlaces: 2 },
  { code: 'GBP', nameEn: 'British Pound', nameAr: 'جنيه إسترليني', symbol: '£', decimalPlaces: 2 },
]

const TIMEZONES = [
  { ianaName: 'Asia/Riyadh', labelEn: 'Riyadh (UTC+03:00)', labelAr: 'الرياض (UTC+03:00)', utcOffsetMinutes: 180 },
  { ianaName: 'Asia/Dubai', labelEn: 'Dubai (UTC+04:00)', labelAr: 'دبي (UTC+04:00)', utcOffsetMinutes: 240 },
  { ianaName: 'Africa/Cairo', labelEn: 'Cairo (UTC+02:00)', labelAr: 'القاهرة (UTC+02:00)', utcOffsetMinutes: 120 },
  { ianaName: 'Asia/Qatar', labelEn: 'Doha (UTC+03:00)', labelAr: 'الدوحة (UTC+03:00)', utcOffsetMinutes: 180 },
  { ianaName: 'Asia/Kuwait', labelEn: 'Kuwait (UTC+03:00)', labelAr: 'الكويت (UTC+03:00)', utcOffsetMinutes: 180 },
  { ianaName: 'Asia/Amman', labelEn: 'Amman (UTC+03:00)', labelAr: 'عمّان (UTC+03:00)', utcOffsetMinutes: 180 },
  { ianaName: 'UTC', labelEn: 'UTC (UTC+00:00)', labelAr: 'التوقيت العالمي (UTC+00:00)', utcOffsetMinutes: 0 },
  { ianaName: 'Europe/London', labelEn: 'London (UTC+00:00)', labelAr: 'لندن (UTC+00:00)', utcOffsetMinutes: 0 },
  { ianaName: 'America/New_York', labelEn: 'New York (UTC-05:00)', labelAr: 'نيويورك (UTC-05:00)', utcOffsetMinutes: -300 },
  { ianaName: 'America/Chicago', labelEn: 'Chicago (UTC-06:00)', labelAr: 'شيكاغو (UTC-06:00)', utcOffsetMinutes: -360 },
]

const CITIES: Record<string, Array<{ code: string; nameEn: string; nameAr: string }>> = {
  SA: [
    { code: 'RUH', nameEn: 'Riyadh', nameAr: 'الرياض' },
    { code: 'JED', nameEn: 'Jeddah', nameAr: 'جدة' },
    { code: 'DMM', nameEn: 'Dammam', nameAr: 'الدمام' },
  ],
  AE: [
    { code: 'DXB', nameEn: 'Dubai', nameAr: 'دبي' },
    { code: 'AUH', nameEn: 'Abu Dhabi', nameAr: 'أبوظبي' },
    { code: 'SHJ', nameEn: 'Sharjah', nameAr: 'الشارقة' },
  ],
  EG: [
    { code: 'CAI', nameEn: 'Cairo', nameAr: 'القاهرة' },
    { code: 'ALY', nameEn: 'Alexandria', nameAr: 'الإسكندرية' },
    { code: 'GIZ', nameEn: 'Giza', nameAr: 'الجيزة' },
  ],
  QA: [{ code: 'DOH', nameEn: 'Doha', nameAr: 'الدوحة' }],
  KW: [{ code: 'KWI', nameEn: 'Kuwait City', nameAr: 'مدينة الكويت' }],
  US: [
    { code: 'AUS', nameEn: 'Austin', nameAr: 'أوستن' },
    { code: 'NYC', nameEn: 'New York', nameAr: 'نيويورك' },
    { code: 'DEN', nameEn: 'Denver', nameAr: 'دنفر' },
  ],
  GB: [{ code: 'LON', nameEn: 'London', nameAr: 'لندن' }],
}

/**
 * Seeds default company role templates for a newly created company without overwriting
 * customized roles if already present.
 */
export async function seedCompanyRoleTemplates(
  prisma: PrismaClient,
  companyId: string,
  grantedByUserId?: string,
): Promise<void> {
  const perms = await prisma.permission.findMany({ select: { id: true, code: true } })
  const permByCode = new Map(perms.map((p) => [p.code, p.id]))

  for (const tpl of COMPANY_ROLE_TEMPLATES) {
    const existing = await prisma.role.findFirst({
      where: { scopeType: 'COMPANY', companyId, code: tpl.code },
      select: { id: true },
    })
    if (existing) continue

    const role = await prisma.role.create({
      data: {
        scopeType: 'COMPANY',
        companyId,
        code: tpl.code,
        nameEn: tpl.nameEn,
        nameAr: tpl.nameAr,
        description: tpl.description,
        isSystemTemplate: true,
        hierarchyRank: tpl.hierarchyRank,
      },
    })

    const rpData = tpl.permissions
      .map((code) => permByCode.get(code))
      .filter((id): id is string => Boolean(id))
      .map((permissionId) => ({
        roleId: role.id,
        permissionId,
        grantedByUserId: grantedByUserId ?? null,
      }))

    if (rpData.length > 0) {
      await prisma.rolePermission.createMany({ data: rpData, skipDuplicates: true })
    }
  }
}

export async function seedOrgStaff(prisma: PrismaClient) {
  // 1. Countries & Cities
  for (const c of COUNTRIES) {
    const country = await prisma.country.upsert({
      where: { iso2: c.iso2 },
      update: {},
      create: c,
    })
    const cityList = CITIES[c.iso2] ?? []
    for (const city of cityList) {
      await prisma.city.upsert({
        where: { countryId_nameEn: { countryId: country.id, nameEn: city.nameEn } },
        update: {},
        create: { countryId: country.id, code: city.code, nameEn: city.nameEn, nameAr: city.nameAr },
      })
    }
  }

  // 2. Currencies & Timezones
  for (const cur of CURRENCIES) {
    await prisma.currency.upsert({ where: { code: cur.code }, update: {}, create: cur })
  }
  for (const tz of TIMEZONES) {
    await prisma.timezone.upsert({ where: { ianaName: tz.ianaName }, update: {}, create: tz })
  }

  // 3. Permission Modules
  const moduleIdByCode = new Map<string, string>()
  for (const mod of PERMISSION_MODULES) {
    const row = await prisma.permissionModule.upsert({
      where: { code: mod.code },
      update: { nameEn: mod.nameEn, nameAr: mod.nameAr, sortOrder: mod.sortOrder },
      create: { ...mod, isSystem: true },
    })
    moduleIdByCode.set(mod.code, row.id)
  }

  // 4. Permissions Catalog (idempotent; preserves custom isActive toggles)
  const permIdByCode = new Map<string, string>()
  for (const p of PERMISSIONS_CATALOG) {
    const moduleId = moduleIdByCode.get(p.moduleCode)
    if (!moduleId) continue
    const row = await prisma.permission.upsert({
      where: { code: p.code },
      update: {},
      create: {
        moduleId,
        resource: p.resource,
        action: p.action,
        code: p.code,
        nameEn: p.nameEn,
        nameAr: p.nameAr,
        accessKind: p.accessKind,
        isSystem: true,
        isActive: true,
      },
    })
    permIdByCode.set(p.code, row.id)
  }

  // 5. Platform Roles (never overwrite customized role permissions if role already exists)
  let platformRolesCreated = 0
  for (const tpl of PLATFORM_ROLE_TEMPLATES) {
    const existing = await prisma.role.findFirst({
      where: { scopeType: 'PLATFORM', companyId: null, code: tpl.code },
      select: { id: true },
    })
    if (existing) {
      // Ensure super admin always receives newly added catalog permissions safely
      if (tpl.code === 'platform_super_admin') {
        const superRp = tpl.permissions
          .map((code) => permIdByCode.get(code))
          .filter((id): id is string => Boolean(id))
          .map((permissionId) => ({ roleId: existing.id, permissionId }))
        await prisma.rolePermission.createMany({ data: superRp, skipDuplicates: true })
      }
      continue
    }

    const role = await prisma.role.create({
      data: {
        scopeType: 'PLATFORM',
        companyId: null,
        code: tpl.code,
        nameEn: tpl.nameEn,
        nameAr: tpl.nameAr,
        description: tpl.description,
        isSystemTemplate: true,
        hierarchyRank: tpl.hierarchyRank,
      },
    })
    const rpData = tpl.permissions
      .map((code) => permIdByCode.get(code))
      .filter((id): id is string => Boolean(id))
      .map((permissionId) => ({ roleId: role.id, permissionId }))
    await prisma.rolePermission.createMany({ data: rpData, skipDuplicates: true })
    platformRolesCreated += 1
  }

  const [countriesCount, currenciesCount, timezonesCount, citiesCount, modulesCount, permissionsCount, rolesCount] =
    await Promise.all([
      prisma.country.count(),
      prisma.currency.count(),
      prisma.timezone.count(),
      prisma.city.count(),
      prisma.permissionModule.count(),
      prisma.permission.count(),
      prisma.role.count({ where: { scopeType: 'PLATFORM' } }),
    ])

  return {
    countriesCount,
    currenciesCount,
    timezonesCount,
    citiesCount,
    modulesCount,
    permissionsCount,
    platformRolesCount: rolesCount,
    platformRolesCreated,
  }
}

// Allow direct execution via `tsx prisma/seed-org-staff.ts`
const isDirect = import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/') ?? '')
if (isDirect) {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL
  if (!connectionString) throw new Error('DATABASE_URL is required for seeding')
  const pool = new Pool({ connectionString })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
  seedOrgStaff(prisma)
    .then((summary) => {
      console.log('Org & Staff seed complete:', summary)
    })
    .catch((err) => {
      console.error('Seed failed:', err)
      process.exitCode = 1
    })
    .finally(async () => {
      await prisma.$disconnect()
      await pool.end()
    })
}
