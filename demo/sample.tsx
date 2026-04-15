export function UserList({ users }: { users: { id: number; name: string }[] }) {
  const active = users.filter((user) => user.id > 0);
  const names = active.map((user) => user.name);
  if (!names.length) {
    return <section>No users</section>;
  }
  return (
    <section>
      <h1>User List</h1>
      <ul>
        {names.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </section>
  );
}
