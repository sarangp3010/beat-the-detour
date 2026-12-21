## Analyze Before Implementing
- Review existing code patterns and conventions before making changes
- Understand the current architecture and data flow
- Check if similar functionality already exists in the codebase
- Examine relevant test files to understand expected behavior

## Read Only Relevant Files
- Focus on files directly related to the task at hand
- Use grep or search tools to find specific implementations
- Read source files before modifying them
- Understand dependencies and relationships between modules

## Reuse Existing Components
- Leverage existing UI components when possible
- Follow established patterns for state management
- Utilize existing utility functions and helper methods
- Maintain consistency with current code style

## Implement Incrementally
- Make small, focused changes
- Test each change thoroughly before moving to the next
- Ensure backward compatibility where possible
- Document any breaking changes

## Run Relevant Tests
- Run the following checks from `app/`.
- Execute `npm test` to run all unit tests
- Run `npm run validate` to verify board integrity
- Run `npm run typecheck` for TypeScript validation
- Test on both Android and iOS platforms when applicable

## Review Git Diffs
- Always review changes before committing
- Ensure only intended modifications are included
- Check that no secrets or sensitive data were committed
- Verify that changes align with project goals

## Update Project Memory After Significant Changes
- Update documentation files (.ai/PROJECT_CONTEXT.md, .ai/DECISIONS.md, etc.) when architecture changes occur
- Add notes about new features or major modifications
- Keep knowledge files in sync with actual implementation
