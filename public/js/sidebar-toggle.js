// Este arquivo foi modificado para manter a sidebar sempre visível
// conforme solicitação do usuário

document.addEventListener("DOMContentLoaded", function() {
    const mobileSidebarToggle = document.getElementById("mobileSidebarToggle");
    const sidebarMenu = document.getElementById("sidebarMenu");
    const body = document.body;

    // Sempre mantém a sidebar expandida em desktop
    body.classList.add("sidebar-expanded");
    body.classList.remove("sidebar-collapsed");

    // Apenas para mobile, mantemos a funcionalidade de toggle
    // Event listener para o botão de toggle mobile (Bootstrap)
    if (mobileSidebarToggle && sidebarMenu) {
        mobileSidebarToggle.addEventListener("click", function() {
            setTimeout(() => {
                if (sidebarMenu.classList.contains("show")) {
                    body.classList.add("sidebar-expanded");
                    body.classList.remove("sidebar-collapsed");
                } else {
                    body.classList.remove("sidebar-expanded");
                    body.classList.add("sidebar-collapsed");
                }
            }, 50);
        });
    }

    // Define o estado inicial da sidebar no carregamento da página
    if (window.innerWidth < 768) { // Mobile
        body.classList.remove("sidebar-expanded");
        body.classList.add("sidebar-collapsed");
        if(sidebarMenu) sidebarMenu.classList.remove("show");
    } else { // Desktop / Tablet - sempre expandida
        body.classList.add("sidebar-expanded");
        body.classList.remove("sidebar-collapsed");
    }

    // Adiciona listener para redimensionamento da janela
    window.addEventListener('resize', function() {
        if (window.innerWidth >= 768) {
            // Em desktop/tablet, sempre mantém expandida
            body.classList.add("sidebar-expanded");
            body.classList.remove("sidebar-collapsed");
        }
    });
});
