# Contributing to ChessVault

Thank you for your interest in contributing to ChessVault! This document provides guidelines and instructions for contributing to the project.

## Code of Conduct

Please be respectful and constructive in all interactions. We aim to maintain a welcoming and inclusive environment for all contributors.

## How to Contribute

### Reporting Bugs

If you find a bug, please open an issue with:

1. **Clear title** - Describe the issue concisely
2. **Steps to reproduce** - Detailed steps to trigger the bug
3. **Expected behavior** - What should happen
4. **Actual behavior** - What actually happens
5. **Environment** - Browser, OS, ChessVault version
6. **Screenshots** - If applicable

### Suggesting Features

Feature requests are welcome! Please include:

1. **Use case** - Why is this feature needed?
2. **Proposed solution** - How should it work?
3. **Alternatives** - Other approaches you've considered
4. **Examples** - Similar features in other apps

### Submitting Pull Requests

1. **Fork the repository** and create a new branch from `main`
2. **Make your changes** with clear, focused commits
3. **Test thoroughly** - Ensure nothing breaks
4. **Update documentation** - If you change functionality
5. **Submit a PR** with a clear description of changes

### Development Workflow

```bash
# Clone your fork
git clone https://github.com/yourusername/chessvault.git
cd chessvault

# Create a feature branch
git checkout -b feature/your-feature-name

# Install dependencies
pnpm install

# Start development server
cd client && pnpm dev

# Make changes and test

# Commit with clear messages
git commit -m "Add feature: description"

# Push to your fork
git push origin feature/your-feature-name

# Open a pull request on GitHub
```

## Code Style

- **TypeScript** - Use strict typing, avoid `any`
- **React** - Functional components with hooks
- **Formatting** - Use Prettier defaults
- **Naming** - camelCase for variables, PascalCase for components
- **Comments** - Explain "why", not "what"

## Testing

Before submitting a PR:

1. Test all affected features manually
2. Verify no TypeScript errors (`pnpm type-check`)
3. Test in multiple browsers if UI changes
4. Check console for errors

## Project Structure

```
client/src/
├── components/     # Reusable UI components
├── pages/          # Page-level components
├── lib/            # Utilities and wrappers
├── contexts/       # React contexts
└── hooks/          # Custom hooks
```

## Areas for Contribution

### High Priority
- Bug fixes
- Performance improvements
- Documentation improvements
- Browser compatibility fixes

### Medium Priority
- New features from roadmap
- UI/UX enhancements
- Accessibility improvements
- Test coverage

### Low Priority
- Code refactoring
- Minor optimizations
- Style improvements

## Questions?

If you have questions about contributing:

1. Check existing issues and discussions
2. Open a new discussion
3. Reach out in the community

Thank you for contributing to ChessVault! ♟️
