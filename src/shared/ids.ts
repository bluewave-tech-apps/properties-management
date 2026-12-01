declare const brand: unique symbol
type Brand<TBase, TName extends string> = TBase & { readonly [brand]: TName }

export type PropertyId = Brand<string, 'PropertyId'>
export type CustomerId = Brand<string, 'CustomerId'>
export type ContactMessageId = Brand<string, 'ContactMessageId'>

export const PropertyId = (value: string): PropertyId => value as PropertyId
export const CustomerId = (value: string): CustomerId => value as CustomerId
export const ContactMessageId = (value: string): ContactMessageId => value as ContactMessageId
