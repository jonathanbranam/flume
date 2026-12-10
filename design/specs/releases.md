# Releases

Flume reports which release and commit it is, and prints a bug-report template that carries that
version, so a bug report emailed from another machine can be traced to the code that produced it.

Assumptions (recorded on fl-jc84): the release is the version number in the checkout's package metadata; the commit is the 12-character short id; neither command needs the daemon. Not yet specified: embedding a release tag in the version line (the commit identifies the tag).

## Requirements

### Requirement: version  {#r-3f8a}

When the user runs "flume --version", flume SHALL print one line, "<release> (<commit>)", and exit with code 0.

The release is the version number of the checkout. The commit is the short git commit id of the checkout, or "unknown" when flume does not run from a git checkout.

#### Scenario: version in a git checkout  {#s-9b9e}

*Verification*: **executable**

- **GIVEN** flume runs from a git checkout
- **WHEN** the user runs flume with the argument --version
- **THEN** the output is one line holding the release number, a space, and the commit id in parentheses
- **AND** the exit code is 0

#### Scenario: version outside a git checkout  {#s-90c6}

*Verification*: **executable**

- **GIVEN** flume runs from a copy that is not a git checkout
- **WHEN** the user runs flume with the argument --version
- **THEN** the output is the release number followed by (unknown)

### Requirement: bug report template  {#r-4221}

When the user runs "flume help bug", flume SHALL print a bug-report template to standard output and exit with code 0. The template SHALL begin with a front matter block between two lines of three dashes, with the fields title, kind, status, filed_with, task, found_in and fixed_in, in that order; found_in SHALL hold the release number that "flume --version" prints. When a daemon answers, a field daemon, holding the daemon's "<version> (<commit>)", SHALL come right after found_in. The template SHALL have empty sections for the command run, the expected behaviour and the actual behaviour, and SHALL NOT contain a version line. After the template, flume SHALL print a note that the project filing the issue owns its copy of the template and how to keep it up to date.

#### Scenario: template has the front matter  {#s-4e20}

*Verification*: **executable**

- **GIVEN** flume runs from a git checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output begins with a line that is three dashes
- **AND** the front matter has the fields title, kind, status, filed_with, task, found_in and fixed_in, in that order
- **AND** the field filed_with is flume
- **AND** the field found_in is the release number that flume --version prints
- **AND** the exit code is 0

#### Scenario: template names the daemon  {#s-9773}

*Verification*: **executable**

- **GIVEN** a daemon running
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the field daemon comes right after found_in and holds the daemon's version and commit

#### Scenario: template has no version line  {#s-d061}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** no line of the output starts with the word Version

#### Scenario: bug note explains the front matter  {#s-b02a}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output ends with a note that says the project that files the issue owns the file
- **AND** the output says to set task when flume answers with its ticket ID
- **AND** the output says to set fixed_in and status to fixed from flume's CHANGELOG
- **AND** the exit code is 0

#### Scenario: template has sections to fill in  {#s-31d3}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output has the headings Command, Expected and Actual, in that order

### Requirement: bug report lifecycle  {#r-832b}

When the user runs "flume help bug", flume SHALL print a status field whose value is drafted, and the note after the template SHALL name each status with the event that sets it: submitted when the text is sent to flume, accepted with the ticket ID in task, fixed with fixed_in, verified after the filer checks the fix, and dropped when flume declines the report. The note SHALL say that a resolved report is closed by committing its final status in one commit and removing the file with git rm in a separate commit. The template SHALL have the top heading Flume bug report, and its only heading at level one.

#### Scenario: template starts a report as drafted  {#s-74ba}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output has the line status: drafted
- **AND** the output has the line # Flume bug report, and no other line starts with a single number sign

#### Scenario: note names every status and its trigger  {#s-288f}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output says to set status to submitted when the text is sent to flume
- **AND** the output says to set task and status to accepted when flume answers with its ticket ID
- **AND** the output says to set status to dropped and write the reason in the file
- **AND** the output says a human confirms a drop before an agent makes it

#### Scenario: note says how to close a resolved report  {#s-098e}

*Verification*: **executable**

- **GIVEN** any checkout
- **WHEN** the user runs flume with the arguments help and bug
- **THEN** the output says to commit the file with its final status as its own commit
- **AND** the output says to remove the file with git rm in a separate commit
- **AND** the exit code is 0
