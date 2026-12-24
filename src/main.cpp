#include <QGuiApplication>
#include <QIcon>
#include <QQmlApplicationEngine>
#include <QQuickStyle>
#include <QQuickWindow>
#include <QSurfaceFormat>
#include <QtQuick3D/qquick3d.h>

#include <KAboutData>
#include <KDBusService>
#include <KLocalizedString>
#include <KWindowSystem>

int main(int argc, char *argv[])
{
    QGuiApplication app(argc, argv);
    // The graphics the 3D trail needs. Asked for once the app exists: Qt
    // probes the driver to choose it. The trail smooths its own edges; with
    // multisampling on the window too, Qt stops smoothing the round buttons.
    QSurfaceFormat format = QQuick3D::idealSurfaceFormat();
    format.setSamples(0);
    QSurfaceFormat::setDefaultFormat(format);
    QCoreApplication::setOrganizationName(QStringLiteral("Good Input"));
    KLocalizedString::setApplicationDomain("kribbage");

    KAboutData about(QStringLiteral("kribbage"), i18n("Kribbage"), QStringLiteral(KRIBBAGE_VERSION),
                     i18n("Cribbage for two: you and the computer"), KAboutLicense::GPL_V3,
                     i18n("© 2026 Good Input"));
    about.setDesktopFileName(QStringLiteral("co.goodinput.Kribbage"));
    about.setOrganizationDomain("goodinput.co");
    KAboutData::setApplicationData(about);
    // The installed icon, or the copy built in when run from the build folder.
    QGuiApplication::setWindowIcon(QIcon::fromTheme(QStringLiteral("co.goodinput.Kribbage"),
                                                    QIcon(QStringLiteral(":/packaging/co.goodinput.Kribbage.svg"))));

    if (qEnvironmentVariableIsEmpty("QT_QUICK_CONTROLS_STYLE"))
        QQuickStyle::setStyle(QStringLiteral("org.kde.desktop"));

    // One window at a time, since there is one game on the table. Opening
    // Kribbage again brings that window forward.
    KDBusService service(KDBusService::Unique | KDBusService::NoExitOnFailure);
    if (!service.isRegistered() && !service.errorMessage().isEmpty())
        qWarning("%s", qPrintable(service.errorMessage()));

    QQmlApplicationEngine engine;
    QObject::connect(&service, &KDBusService::activateRequested, &engine, [&engine] {
        const auto roots = engine.rootObjects();
        auto *window = roots.isEmpty() ? nullptr : qobject_cast<QQuickWindow *>(roots.first());
        if (!window)
            return;
        KWindowSystem::updateStartupId(window);
        if (window->windowState() == Qt::WindowMinimized)
            window->showNormal();
        window->raise();
        KWindowSystem::activateWindow(window);
    });
    QObject::connect(&engine, &QQmlApplicationEngine::objectCreationFailed, &app,
                     [] { QCoreApplication::exit(1); }, Qt::QueuedConnection);
    engine.loadFromModule("co.goodinput.Kribbage", "Main");
    return app.exec();
}
