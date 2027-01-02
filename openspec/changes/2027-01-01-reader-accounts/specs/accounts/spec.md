# Spec Delta

## ADDED Requirements

### Requirement: A visitor can create their own account

The system SHALL offer a public sign-up that any visitor may use, and SHALL
require a first name and a last name in addition to an email address and a
password. The sign-up SHALL reject a request that is missing either name.

#### Scenario: A visitor signs up

- **WHEN** a visitor submits a first name, a last name, an email address and
  a password
- **THEN** an account is created for that address
- **AND** the account carries the role `user`

#### Scenario: A first name is missing

- **WHEN** a visitor submits a sign-up with no first name
- **THEN** no account is created
- **AND** the response says which field is missing

#### Scenario: A last name is missing

- **WHEN** a visitor submits a sign-up with no last name
- **THEN** no account is created
- **AND** the response says which field is missing

#### Scenario: The address is already registered

- **WHEN** a visitor submits a sign-up for an address that already has an
  account
- **THEN** no second account is created
- **AND** the response says the address is already in use

#### Scenario: The sign-ups are throttled

- **WHEN** one address submits more sign-ups than the limit allows in an
  hour
- **THEN** the further sign-ups are refused
- **AND** the response says when the address may try again

#### Scenario: The reader is signed in

- **WHEN** a visitor's sign-up succeeds
- **THEN** the visitor is signed in

### Requirement: The operator is told about a new account

The system SHALL email the operator when an account is created, and that
email SHALL name the account: its first name, its last name, its email
address, and the date it was created.

#### Scenario: An account is created

- **WHEN** a reader creates an account
- **THEN** the operator receives one email naming the account

#### Scenario: The same address signs up again

- **WHEN** a reader submits a sign-up for an address that already has an
  account
- **THEN** no second account is created
- **AND** the operator receives no second email about that address

#### Scenario: The mail cannot be sent

- **WHEN** the notification cannot be delivered
- **THEN** the account still exists
- **AND** the reader is still signed in
- **AND** the failure is logged

### Requirement: A reader may confirm their address

The system SHALL offer a signed-in reader the chance to confirm their email
address, by a link sent to that address, and SHALL record that the address
was confirmed. Nothing SHALL be held back until the address is confirmed.

#### Scenario: The reader confirms their address

- **WHEN** a reader follows the confirmation link sent to their address
- **THEN** the account records that the address was confirmed
- **AND** the reader is returned to the page they came from

#### Scenario: The reader uses the account before confirming

- **WHEN** a reader reads, sings or keeps their library without confirming
  their address
- **THEN** they may do so

#### Scenario: The link is used twice

- **WHEN** a confirmation link that has already been used is followed again
- **THEN** the account records nothing further
- **AND** the reader is told the link has expired

#### Scenario: The link has expired

- **WHEN** a reader follows a confirmation link that has expired
- **THEN** the reader is told the link has expired
- **AND** the reader is offered another

### Requirement: The reader may ask for another confirmation

The system SHALL let a reader ask for the confirmation to be sent again, and
SHALL NOT say whether the address has an account.

#### Scenario: The reader asks again

- **WHEN** a reader asks for the confirmation to be sent again
- **THEN** the confirmation is sent
- **AND** the response does not say whether the address has an account

### Requirement: A new account is a reader's account

The system SHALL give an account created through the public sign-up the role
`user`. The role `precentor` SHALL remain available to the operator for
accounts the operator creates by hand.

#### Scenario: A reader signs up

- **WHEN** a visitor creates an account through the public sign-up
- **THEN** the account's role is `user`
- **AND** the account is not an administrator's account

### Requirement: The precentor's pages are open to every signed-in reader

The system SHALL admit every signed-in reader to `/precent` and to the
reader's own plan, and SHALL NOT ask a reader to request rights before
using them.

#### Scenario: A reader opens the precentor's pages

- **WHEN** a reader with an account made through the public sign-up opens
  `/precent`
- **THEN** the page is shown to them

#### Scenario: A reader's own plan

- **WHEN** a reader with an account made through the public sign-up opens the
  reader's own plan
- **THEN** the plan is shown to them
- **AND** the plan is their own

### Requirement: The sign-in page offers an account

The system SHALL offer, on the sign-in page, a way to create an account, and
SHALL NOT offer a way to request rights from the operator.

#### Scenario: A visitor without an account reaches the sign-in page

- **WHEN** a visitor who has no account opens the sign-in page
- **THEN** the page offers a way to create an account
- **AND** the page does not offer a way to ask the operator for rights

#### Scenario: The sign-in page's wording

- **WHEN** a visitor opens the sign-in page
- **THEN** the page does not call the reader a precentor
