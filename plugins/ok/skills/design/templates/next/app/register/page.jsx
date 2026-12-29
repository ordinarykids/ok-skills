import { Register } from './register.jsx';

export const metadata = { title: 'Register, Bureau of Marks' };

// What is in the address is read here, on the server, so that a link opens the same screen.
export default async function Page({ searchParams }) {
  const { view, order } = await searchParams;
  return <Register view={view} order={order} />;
}
