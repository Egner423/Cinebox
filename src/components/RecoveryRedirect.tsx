"use client";

import { useEffect } from "react";

/** Se o link de recuperação cair em outra página (ex.: a inicial), leva para a tela de nova senha mantendo o acesso do link. */
export function RecoveryRedirect() {
  useEffect(() => {
    const { hash, pathname } = window.location;
    if (hash.includes("type=recovery") && pathname !== "/redefinir-senha") {
      window.location.replace(`/redefinir-senha${hash}`);
    }
  }, []);
  return null;
}
