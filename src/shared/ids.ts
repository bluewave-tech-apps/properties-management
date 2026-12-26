declare const brand: unique symbol
type Brand<TBase, TName extends string> = TBase & { readonly [brand]: TName }

export type PropertyId = Brand<string, 'PropertyId'>
export type CustomerId = Brand<string, 'CustomerId'>
export type ContactMessageId = Brand<string, 'ContactMessageId'>
export type CompanyId = Brand<string, 'CompanyId'>
export type BranchId = Brand<string, 'BranchId'>
export type DepartmentId = Brand<string, 'DepartmentId'>
export type TeamId = Brand<string, 'TeamId'>
export type EmployeeId = Brand<string, 'EmployeeId'>
export type UserProfileId = Brand<string, 'UserProfileId'>
export type RoleId = Brand<string, 'RoleId'>
export type PermissionId = Brand<string, 'PermissionId'>
export type DataScopeId = Brand<string, 'DataScopeId'>
export type PortfolioId = Brand<string, 'PortfolioId'>

export const PropertyId = (value: string): PropertyId => value as PropertyId
export const CustomerId = (value: string): CustomerId => value as CustomerId
export const ContactMessageId = (value: string): ContactMessageId => value as ContactMessageId
export const CompanyId = (value: string): CompanyId => value as CompanyId
export const BranchId = (value: string): BranchId => value as BranchId
export const DepartmentId = (value: string): DepartmentId => value as DepartmentId
export const TeamId = (value: string): TeamId => value as TeamId
export const EmployeeId = (value: string): EmployeeId => value as EmployeeId
export const UserProfileId = (value: string): UserProfileId => value as UserProfileId
export const RoleId = (value: string): RoleId => value as RoleId
export const PermissionId = (value: string): PermissionId => value as PermissionId
export const DataScopeId = (value: string): DataScopeId => value as DataScopeId
export const PortfolioId = (value: string): PortfolioId => value as PortfolioId
