import { BadgeCheck, Bell, Boxes, ClipboardList, Heart, History, LayoutDashboard, LifeBuoy, MapPin, MessageSquare, Package, ReceiptText, ShieldCheck, Star, Tags, User, Users } from 'lucide-react';
import { Component, lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes } from 'react-router';
import { Dashboard, RequireRole, StoreLayout, type SideLink } from './components/Layout.tsx';
import { Button, ButtonLink, Empty, Rows } from './components/ui.tsx';
import { Home } from './pages/Home.tsx';

const Shop = lazy(() => import('./pages/Shop.tsx'));
const Perfume = lazy(() => import('./pages/Perfume.tsx'));
const About = lazy(() => import('./pages/About.tsx'));
const Services = lazy(() => import('./pages/Services.tsx'));
const Bag = lazy(() => import('./pages/Bag.tsx'));
const Checkout = lazy(() => import('./pages/Checkout.tsx'));
const auth = () => import('./pages/Auth.tsx');
const Login = lazy(() => auth().then((m) => ({ default: m.Login })));
const Register = lazy(() => auth().then((m) => ({ default: m.Register })));
const NewPassword = lazy(() => auth().then((m) => ({ default: m.NewPassword })));
const Overview = lazy(() => import('./pages/account/Overview.tsx'));
const Orders = lazy(() => import('./pages/account/Orders.tsx'));
const OrderPage = lazy(() => import('./pages/account/OrderPage.tsx'));
const Payments = lazy(() => import('./pages/account/Payments.tsx'));
const Wishlist = lazy(() => import('./pages/account/Wishlist.tsx'));
const Addresses = lazy(() => import('./pages/account/Addresses.tsx'));
const Profile = lazy(() => import('./pages/account/Profile.tsx'));
const Security = lazy(() => import('./pages/account/Security.tsx'));
const Notifications = lazy(() => import('./pages/account/Notifications.tsx'));
const MyReviews = lazy(() => import('./pages/account/Reviews.tsx'));
const help = () => import('./pages/account/Help.tsx');
const Help = lazy(help);
const HelpThread = lazy(() => help().then((m) => ({ default: m.HelpThread })));
const adminHelp = () => import('./pages/admin/Help.tsx');
const AdminHelp = lazy(adminHelp);
const HelpAnswer = lazy(() => adminHelp().then((m) => ({ default: m.HelpAnswer })));
const Stats = lazy(() => import('./pages/admin/Stats.tsx'));
const Products = lazy(() => import('./pages/admin/Products.tsx'));
const ProductForm = lazy(() => import('./pages/admin/ProductForm.tsx'));
const AdminOrders = lazy(() => import('./pages/admin/Orders.tsx'));
const AdminOrder = lazy(() => import('./pages/admin/OrderDetail.tsx'));
const AdminPayments = lazy(() => import('./pages/admin/Payments.tsx'));
const Taxonomies = lazy(() => import('./pages/admin/Taxonomies.tsx'));
const AdminUsers = lazy(() => import('./pages/admin/Users.tsx'));
const Reviews = lazy(() => import('./pages/admin/Reviews.tsx'));
const Activity = lazy(() => import('./pages/admin/Activity.tsx'));

const ACCOUNT: SideLink[] = [['/account', 'Overview', LayoutDashboard], ['/account/notifications', 'Notifications', Bell], ['/account/orders', 'Orders', Package], ['/account/reviews', 'Reviews', Star], ['/account/help', 'Help', LifeBuoy], ['/account/transactions', 'Transactions', ReceiptText], ['/account/wishlist', 'Wishlist', Heart], ['/account/addresses', 'Addresses', MapPin], ['/account/profile', 'Profile', User], ['/account/security', 'Security', ShieldCheck]];
const ADMIN: SideLink[] = [['/admin', 'Dashboard', LayoutDashboard], ['/admin/orders', 'Orders', ClipboardList], ['/admin/transactions', 'Transactions', ReceiptText], ['/admin/products', 'Products', Boxes], ['/admin/brands', 'Brands', BadgeCheck], ['/admin/categories', 'Categories', Tags], ['/admin/users', 'Users', Users], ['/admin/reviews', 'Reviews', MessageSquare], ['/admin/help', 'Help', LifeBuoy], ['/admin/activity', 'Activity', History], ['/admin/profile', 'Profile', User], ['/admin/security', 'Security', ShieldCheck]];

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  override render() { return this.state.failed ? <Empty icon={LayoutDashboard} title="This page could not open" action={<Button onClick={() => location.reload()}>Reload</Button>}>Reload the page to get the latest version of the store.</Empty> : this.props.children; }
}
const page = (node: ReactNode) => <Suspense fallback={<div className="wrap py-10"><Rows /></div>}>{node}</Suspense>;

export function App() {
  return (
    <Boundary>
      <Routes>
        <Route element={<StoreLayout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={page(<Shop />)} />
          <Route path="perfume/:slug" element={page(<Perfume />)} />
          <Route path="about" element={page(<About />)} />
          <Route path="services" element={page(<Services />)} />
          <Route path="bag" element={page(<Bag />)} />
          <Route path="login" element={page(<Login />)} />
          <Route path="register" element={page(<Register />)} />
          <Route path="new-password" element={page(<NewPassword />)} />
          <Route path="checkout" element={<RequireRole role="user">{page(<Checkout />)}</RequireRole>} />
          <Route path="account" element={<RequireRole role="user"><Dashboard links={ACCOUNT} /></RequireRole>}>
            <Route index element={page(<Overview />)} />
            <Route path="orders" element={page(<Orders />)} />
            <Route path="orders/:id" element={page(<OrderPage />)} />
            <Route path="notifications" element={page(<Notifications />)} />
            <Route path="reviews" element={page(<MyReviews />)} />
            <Route path="help" element={page(<Help />)} />
            <Route path="help/:id" element={page(<HelpThread />)} />
            <Route path="transactions" element={page(<Payments />)} />
            <Route path="wishlist" element={page(<Wishlist />)} />
            <Route path="addresses" element={page(<Addresses />)} />
            <Route path="profile" element={page(<Profile />)} />
            <Route path="security" element={page(<Security />)} />
          </Route>
          <Route path="*" element={<Empty icon={Package} title="This page does not exist" action={<ButtonLink to="/shop">Browse perfumes</ButtonLink>}>The link may be old, or the address has a typo.</Empty>} />
        </Route>
        <Route path="admin" element={<RequireRole role="admin"><Dashboard admin links={ADMIN} /></RequireRole>}>
          <Route index element={page(<Stats />)} />
          <Route path="orders" element={page(<AdminOrders />)} />
          <Route path="orders/:id" element={page(<AdminOrder />)} />
          <Route path="transactions" element={page(<AdminPayments />)} />
          <Route path="products" element={page(<Products />)} />
          <Route path="products/:id" element={page(<ProductForm />)} />
          <Route path="brands" element={page(<Taxonomies key="brands" kind="brands" />)} />
          <Route path="categories" element={page(<Taxonomies key="categories" kind="categories" />)} />
          <Route path="users" element={page(<AdminUsers />)} />
          <Route path="reviews" element={page(<Reviews />)} />
          <Route path="help" element={page(<AdminHelp />)} />
          <Route path="help/:id" element={page(<HelpAnswer />)} />
          <Route path="activity" element={page(<Activity />)} />
          <Route path="profile" element={page(<Profile />)} />
          <Route path="security" element={page(<Security />)} />
        </Route>
      </Routes>
    </Boundary>
  );
}
