import PageTemplate from "../PageTemplate";
import { Link } from "react-router-dom";
import useAuth from "../../hooks/useAuth";

function CustomSection() {
    const { isAuthenticated } = useAuth();

    return (
        <section className="bg-zinc-950 px-4 py-14 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-6xl grid gap-12 lg:grid-cols-2 lg:items-center">
                <div>
                    <h2 className="text-3xl font-black uppercase text-white mb-6">Your Entire Identity In One Link</h2>
                    <ul className="space-y-4 text-sm font-semibold text-white/80">
                        <li className="flex items-start gap-3">
                            <span className="text-brandOrange text-xl">✓</span>
                            <span>Uncapped, beautiful link lists for your Instagram, TikTok, and Twitter.</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <span className="text-brandOrange text-xl">✓</span>
                            <span>Reflect your personal brand with customized profile pictures and theme colors.</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <span className="text-brandOrange text-xl">✓</span>
                            <span>Drag-and-drop your links to effortlessly re-order priority destinations.</span>
                        </li>
                    </ul>
                    <div className="mt-8">
                        {isAuthenticated ? (
                            <Link to="/bio-editor" className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-1">
                                Open Bio Editor
                            </Link>
                        ) : (
                            <Link to="/register" className="inline-flex rounded-full bg-brandOrange px-6 py-3 text-sm font-black uppercase text-black transition-transform hover:-translate-y-1">
                                Claim Your Name
                            </Link>
                        )}
                    </div>
                </div>
                <div className="rounded-2xl border border-white/10 bg-white/5 p-8 relative flex items-center justify-center">
                    <div className="w-64 bg-black rounded-[2.5rem] border-[6px] border-white/10 p-4 shadow-2xl relative">
                        <div className="w-16 h-16 mx-auto bg-brandOrange rounded-full border-[3px] border-black mt-2"></div>
                        <div className="mt-3 text-center text-white font-black">@hello_world</div>
                        <div className="mt-1 text-center text-[10px] text-white/50 mb-6">Welcome to my space.</div>
                        <div className="space-y-3">
                            <div className="w-full h-10 bg-white/10 rounded overflow-hidden"></div>
                            <div className="w-full h-10 bg-white/10 rounded overflow-hidden"></div>
                            <div className="w-full h-10 bg-brandOrange/20 border border-brandOrange/50 rounded overflow-hidden"></div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}

export default function LinkInBioPage() {
    return (
        <PageTemplate
            title="Link in Bio"
            description="Connect your followers to everything you do with just one beautiful, custom link."
            customSection={<CustomSection />}
        />
    );
}
