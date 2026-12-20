# GitHub Collaboration

Use the repository for code and documentation, GitHub Issues for individual tasks, and one GitHub Project board to show task status. This is a flexible, asynchronous workflow: contributors pick work when they are free, and tasks do not have fixed deadlines.

## One-time setup

1. Make sure both friends have GitHub accounts. A repository owner can invite them from the repository's **Settings → Collaborators** page.
2. Open the repository on GitHub and create a **Project** for this team. A repository-level project keeps the board close to the code.
3. Create a **Board** view and group it by the **Status** field.
4. Configure the Status options, in this order:
   - Backlog — ideas or tasks that need more detail.
   - Ready — clear tasks that anyone can pick up.
   - In Progress — someone has picked up the task.
   - In Review — a pull request is open and waiting for review.
   - Done — the change is merged or the task is otherwise complete.
5. Add the TacticalLab repository as a source for the project, then add existing Issues or create new ones from the project. Keep the project's visibility and access consistent with the repository.
6. Share the project link with the team. No automation, estimates, iterations, or deadline fields are needed to start.

GitHub may offer default Status options when the project is created; edit them to match the five statuses above. Leave due dates blank. The board is a shared view of the work, not a schedule.

## How to use the board

- **Backlog:** Keep rough ideas here. Clarify an idea in an Issue before anyone starts it.
- **Creating an Issue:** Choose the matching template and fill in the objective, expected result, acceptance criteria, relevant area, and testing requirements. Keep it small enough for a contributor to pick up.
- **Ready:** Put small, clear Issues here when they are ready for a volunteer. No one is assigned until they choose it.
- **In Progress:** The contributor assigns themselves to the Issue and moves it here. A short comment about their plan helps avoid duplicate work.
- **In Review:** When a pull request is opened, link the Issue and move it here. Ask another contributor to review when available.
- **Done:** After the pull request is merged, close the Issue and move it here.

If someone becomes unavailable, they can leave a brief handoff comment and move the Issue back to Ready. If the task is no longer clear or suitable for someone to pick up, move it to Backlog.

## Keeping project information current

- Keep [Current Project Status](./03_CURRENT_STATUS.md) limited to features and checks verified in the code.
- Update the status page and roadmap when a meaningful change is merged; do not mark planned work as implemented when a PR is merely open.
- Keep [Backlog](./07_BACKLOG.md) as a source of ideas, not as a second live status board. Use GitHub Issues and the Project for task status.
- Link related Issues and pull requests so a friend can understand the work without being online at the same time.

See [Development Guidelines](./05_DEVELOPMENT_GUIDELINES.md) for branch, pull request, and test practices.
