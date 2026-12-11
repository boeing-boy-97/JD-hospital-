'use client';
import {usePathname} from 'next/navigation';import {Header,Footer,MobileBar} from './SiteShell';import AICallLauncher from './AICallLauncher';import FirebaseProvider,{FirebaseErrorBoundary} from './FirebaseProvider';
export default function AppChrome({children}:{children:React.ReactNode}){const path=usePathname();const content=path.startsWith('/admin')?<main id="main">{children}</main>:<><Header/><main id="main">{children}</main><Footer/><MobileBar/><AICallLauncher/></>;return <FirebaseProvider><FirebaseErrorBoundary>{content}</FirebaseErrorBoundary></FirebaseProvider>}
